import { trainingOperationalPolicy } from '../governance/training-operational-policy';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, StoreProductKind, StoreProductStatus } from '@prisma/client';
import { DatabaseService } from '../database/database.service';
import { createHash, randomUUID } from 'node:crypto';
import { createCommerceContractSnapshot } from '../commerce/commerce-contract-snapshot';

import { normalizeSale, priceActivity } from './activity-promotions';
import { catalogDetails } from './product-catalog';
import { compareStoreOrders, storeOrderPeriod } from './store-order-comparison';

const productFields = ['catalogDetails','sku','nameAr','description','priceMinor','stockQuantity','kind','status'];
const courseFields = ['saleDetails','courseCode','title','description','locationName','startsAt','endsAt','capacity','priceMinor','status'];

@Injectable()
export class StoreOfferingsService {
  constructor(private readonly db: DatabaseService) {}

  async providerScope(tx: Prisma.TransactionClient, accountId: string) {
    const role = await tx.roleAssignment.findFirst({where:{accountId,role:'DIVE_CENTER',status:'ACTIVE',account:{status:'ACTIVE'}}});
    const member = role && await tx.organizationMember.findFirst({where:{accountId,status:'ACTIVE',role:{in:['OWNER','ADMIN']},organization:{kind:'DIVE_CENTER',status:'ACTIVE'}},orderBy:{createdAt:'asc'},select:{organization:{select:{id:true,displayName:true}}}});
    if (!member) throw new ForbiddenException('تتطلب إدارة العروض صلاحية مالك أو مدير مركز نشط.');
    return member.organization;
  }

  private object(input: Record<string,unknown>, allowed: string[]) {
    if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key=>!allowed.includes(key))) throw new BadRequestException('حقول العرض غير صالحة.');
  }
  private text(input: Record<string,unknown>, key: string, max: number, optional = false) {
    const value=input[key];
    if (typeof value !== 'string' || (!optional && !value.trim()) || value.trim().length>max) throw new BadRequestException('تحقق من نصوص العرض وأطوالها.');
    return value.trim();
  }
  private integer(input: Record<string,unknown>, key: string, min = 0) {
    const value=input[key];
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value<min || value>2147483647) throw new BadRequestException('السعر والسعة أو المخزون يجب أن تكون أرقامًا صحيحة ضمن الحد المسموح.');
    return value;
  }
  private status(input: Record<string,unknown>): StoreProductStatus {
    if (!['DRAFT','ACTIVE','INACTIVE'].includes(String(input.status))) throw new BadRequestException('حالة العرض غير صالحة.');
    return input.status as StoreProductStatus;
  }
  private revision(value: unknown) {
    if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw new BadRequestException('حدّث العرض قبل إجراء التعديل.');
    return new Date(value);
  }
  private requestId(value: unknown) {
    if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) throw new BadRequestException('معرّف طلب الحفظ غير صالح.');
    return value;
  }
  private checkRevision(before: {updatedAt: Date}, value: unknown) {
    if (before.updatedAt.getTime()!==this.revision(value).getTime()) throw new ConflictException('تغير العرض. أعد تحميله قبل الحفظ.');
  }
  private same(before: Record<string,unknown>, data: Record<string,unknown>) {
    return Object.entries(data).every(([key,value])=>value instanceof Date ? (before[key] instanceof Date && (before[key] as Date).getTime()===value.getTime()) : key === 'saleDetails' ? JSON.stringify(Object.entries((before[key]??{}) as object).sort())===JSON.stringify(Object.entries(value as object).sort()) : key === 'catalogDetails' ? JSON.stringify(catalogDetails(before[key] ?? {},Number(data.priceMinor))) === JSON.stringify(value) : before[key]===value);
  }
  private async audited(tx: Prisma.TransactionClient, actorId: string, organizationId: string, resource: string, resourceId: string, action: string) {
    await tx.auditEvent.create({data:{action,resource,resourceId,metadata:{actorId,organizationId}}});
  }

  private async retryUnique<T>(work:()=>Promise<T>):Promise<T>{
    try{return await work()}catch(error){
      if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2002')return work();
      throw error;
    }
  }

  catalog(accountId: string) {
    return this.db.serializable(async tx=>{
      const organization=await this.providerScope(tx,accountId);
      const products=await tx.storeProduct.findMany({where:{organizationId:organization.id},orderBy:{createdAt:'desc'},include:{_count:{select:{items:true}}}});
      const courses=await tx.storeCourseOffer.findMany({where:{organizationId:organization.id},orderBy:{startsAt:'desc'},include:{_count:{select:{enrollments:true}}}});
      return {organization,products,courses};
    });
  }

  orderReport(accountId:string,from?:string,to?:string) {
    const day=(value:string|undefined)=>{
      if(value===undefined || value==='')return null;
      if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new BadRequestException('أدخل تاريخًا صحيحًا.');
      const date=new Date(value+'T00:00:00Z');
      if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)throw new BadRequestException('أدخل تاريخًا صحيحًا.');
      return date.getTime()-3*3600000;
    };
    const start=day(from),last=day(to);
    if(start!==null&&last!==null&&last<start)throw new BadRequestException('سبق تاريخ النهاية تاريخ البداية.');
    const lower=start===null?Prisma.empty:Prisma.sql`AND o."createdAt" >= (${new Date(start)}::timestamptz AT TIME ZONE 'UTC')`;
    const upper=last===null?Prisma.empty:Prisma.sql`AND o."createdAt" < (${new Date(last+86400000)}::timestamptz AT TIME ZONE 'UTC')`;
    return this.db.serializable(async tx=>{
      const org=await this.providerScope(tx,accountId);
      // An order can contain several sellers. Aggregate only this seller's original lines.
      // Pre-contract rows fall back to the product's recorded owner.
      return tx.$queryRaw<Array<{id:string;createdAt:Date;status:string;currency:string;totalMinor:number}>>(Prisma.sql`
        SELECT o.id,o."createdAt",o.status,o.currency,sum(i.quantity::bigint*i."unitPriceMinor")::float8 AS "totalMinor"
        FROM "StoreOrderItem" i JOIN "StoreOrder" o ON o.id=i."orderId" JOIN "StoreProduct" p ON p.id=i."productId"
        WHERE (i."contractSnapshot"->'issuer'->>'organizationId'=${org.id} OR (i."contractSnapshot" IS NULL AND p."organizationId"::text=${org.id}))
        ${lower} ${upper}
        GROUP BY o.id,o."createdAt",o.status,o.currency ORDER BY o."createdAt" DESC,o.id DESC LIMIT 200`);
    });
  }

  orderComparison(accountId:string,from?:string,to?:string,compareFrom?:string,compareTo?:string) {
    const current=storeOrderPeriod(from,to),comparison=storeOrderPeriod(compareFrom,compareTo);
    return this.db.serializable(async tx=>{
      const org=await this.providerScope(tx,accountId);
      return compareStoreOrders(tx,org.id,current,comparison);
    });
  }

  private productData(input: Record<string,unknown>) {
    const kind=input.kind;
    if (kind!=='GOODS' && kind!=='SERVICE') throw new BadRequestException('اختر سلعة أو خدمة.');
    const price = this.integer(input,'priceMinor');
    return {...(input.catalogDetails === undefined ? {} : {catalogDetails:catalogDetails(input.catalogDetails,price)}),sku:this.text(input,'sku',80),nameAr:this.text(input,'nameAr',240),description:this.text(input,'description',4000,true),priceMinor:this.integer(input,'priceMinor'),stockQuantity:this.integer(input,'stockQuantity'),kind:kind as StoreProductKind,status:this.status(input),currency:'SAR'};
  }

  saveProduct(accountId: string, input: Record<string,unknown>, id?: string) {
    this.object(input,[...productFields,id?'expectedUpdatedAt':'requestId']);
    const data=this.productData(input),kind=data.kind,price=data.priceMinor;
    const productId=id||this.requestId(input.requestId);
    return this.retryUnique(()=>this.db.serializable(async tx=>{
      const organization=await this.providerScope(tx,accountId),before=await tx.storeProduct.findUnique({where:{id:productId}});
      if (id && (!before || before.organizationId!==organization.id)) throw new NotFoundException('العرض غير موجود في المركز.');
      if (before) {
        if (before.organizationId!==organization.id) throw new ConflictException('تعذر إعادة استخدام طلب الحفظ.');
        if (!id) { if(this.same(before,data)) return before; throw new ConflictException('سبق حفظ هذا الطلب ببيانات مختلفة.'); }
        this.checkRevision(before,input.expectedUpdatedAt);
        if (input.catalogDetails === undefined && before.catalogDetails != null) catalogDetails(before.catalogDetails,price);
        if (before.kind!==kind && await tx.storeOrderItem.count({where:{productId}})) throw new ConflictException('لا يمكن تغيير نوع عرض مرتبط بطلبات.');
      }
      const duplicate=await tx.storeProduct.findUnique({where:{sku:data.sku}});
      if (duplicate && duplicate.id!==productId) throw new ConflictException('رمز المنتج مستخدم. اختر رمزًا آخر.');
      const saved=id ? await tx.storeProduct.update({where:{id:productId},data:{...data,updatedAt:new Date(Math.max(Date.now(),before!.updatedAt.getTime()+1))}}) : await tx.storeProduct.create({data:{id:productId,organizationId:organization.id,...data}});
      await this.audited(tx,accountId,organization.id,'StoreProduct',productId,id?'STORE_OFFER_UPDATED':'STORE_OFFER_CREATED');
      return saved;
    }));
  }

  async importProducts(accountId:string, input:Record<string,unknown>, platform=false) {
    this.object(input,['requestId','rows']);
    const requestId=this.requestId(input.requestId);
    if (!Array.isArray(input.rows) || input.rows.length<1 || input.rows.length>200) {
      throw new BadRequestException('اختر ملفًا يحتوي على منتج واحد إلى ٢٠٠ منتج.');
    }
    const rows=input.rows.map((row:Record<string,unknown>, index:number) => {
      try {
        this.object(row,[...productFields,'currency']);
        const product=this.productData(row);
        const currency=row.currency ?? 'SAR';
        if (typeof currency!=='string' || !/^[A-Z]{3}$/.test(currency) || (!platform && currency!=='SAR')) {
          throw new BadRequestException('تحقق من عملة المنتج.');
        }
        return {...product,currency};
      } catch (error) {
        if (error instanceof BadRequestException) throw new BadRequestException('السطر '+(index+2)+' — '+error.message);
        throw error;
      }
    });
    const skus=rows.map(row=>row.sku);
    if (new Set(skus).size!==skus.length) throw new BadRequestException('يتكرر رقم منتج داخل الملف.');
    const digest=createHash('sha256').update(JSON.stringify(rows)).digest('hex');
    try {
      return await this.retryUnique(()=>this.db.serializable(async tx=>{
        const organizationId=platform ? null : (await this.providerScope(tx,accountId)).id;
        const key='store-product-import:'+accountId+':'+(organizationId??'platform')+':'+requestId;
        await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
        const previous=await tx.operationalSetting.findUnique({where:{key}});
        if (previous) {
          const receipt=previous.value as {digest:string;count:number};
          if (receipt.digest!==digest) throw new ConflictException('استُخدم طلب الاستيراد لملف مختلف.');
          return {requestId,count:receipt.count};
        }
        if (await tx.storeProduct.count({where:{sku:{in:skus}}})) {
          throw new ConflictException('أحد أرقام المنتجات مستخدم بالفعل. لم يُستورد أي صف.');
        }
        const {count}=await tx.storeProduct.createMany({data:rows.map(row=>({...row,organizationId}))});
        await tx.operationalSetting.create({data:{key,value:{digest,count}}});
        await tx.auditEvent.create({data:{resource:'StoreCatalogImport',resourceId:requestId,action:'STORE_PRODUCTS_IMPORTED',metadata:{accountId,organizationId,count}}});
        return {requestId,count};
      }));
    } catch(error) {
      if(error instanceof Prisma.PrismaClientKnownRequestError && error.code==='P2002') throw new ConflictException('تغيّر كتالوج المنتجات أثناء الاستيراد. راجع أرقام المنتجات.');
      throw error;
    }
  }

  saveCourse(accountId: string, input: Record<string,unknown>, id?: string) {
    this.object(input,[...courseFields,id?'expectedUpdatedAt':'requestId']);
    const date=(key:string)=>{const value=input[key];if(typeof value!=='string'||!/(Z|[+-]\d{2}:\d{2})$/.test(value)||!Number.isFinite(Date.parse(value)))throw new BadRequestException('أدخل مواعيد الدورة مع المنطقة الزمنية.');return new Date(value)};
    const data={...(input.saleDetails===undefined?{}:{saleDetails:normalizeSale(input.saleDetails,this.integer(input,'priceMinor'))}),courseCode:this.text(input,'courseCode',80),title:this.text(input,'title',240),description:this.text(input,'description',4000,true),locationName:this.text(input,'locationName',240),startsAt:date('startsAt'),endsAt:date('endsAt'),capacity:this.integer(input,'capacity',1),priceMinor:this.integer(input,'priceMinor'),currency:'SAR',status:this.status(input)};
    if (data.endsAt<=data.startsAt || data.startsAt<=new Date()) throw new BadRequestException('يجب أن تبدأ الدورة مستقبلًا وتنتهي بعد بدايتها.');
    const courseId=id||this.requestId(input.requestId);
    return this.retryUnique(()=>this.db.serializable(async tx=>{
      const organization=await this.providerScope(tx,accountId),before=await tx.storeCourseOffer.findUnique({where:{id:courseId}});
      if(id&&(!before||before.organizationId!==organization.id))throw new NotFoundException('الدورة غير موجودة في المركز.');
      if(before){
        if(before.organizationId!==organization.id)throw new ConflictException('تعذر إعادة استخدام طلب الحفظ.');
        if(!id){if(this.same(before,data))return before;throw new ConflictException('سبق حفظ هذا الطلب ببيانات مختلفة.');}
        this.checkRevision(before,input.expectedUpdatedAt);
        const enrolled=await tx.trainingEnrollment.count({where:{storeCourseOfferId:courseId,status:{not:'CANCELLED'}}});
        if(data.capacity<enrolled)throw new ConflictException('لا يمكن خفض السعة دون عدد المسجلين.');
        if(enrolled&&(before.courseCode!==data.courseCode||before.startsAt.getTime()!==data.startsAt.getTime()||before.endsAt.getTime()!==data.endsAt.getTime()||before.locationName!==data.locationName))throw new ConflictException('الدورة مرتبطة بطلاب. لا يمكن تغيير برنامجها أو موعدها أو موقعها من المتجر.');
      }
      const saved=id?await tx.storeCourseOffer.update({where:{id:courseId},data:{...data,updatedAt:new Date(Math.max(Date.now(),before!.updatedAt.getTime()+1))}}):await tx.storeCourseOffer.create({data:{id:courseId,organizationId:organization.id,...data}});
      await this.audited(tx,accountId,organization.id,'StoreCourseOffer',courseId,id?'STORE_COURSE_UPDATED':'STORE_COURSE_CREATED');
      return saved;
    }));
  }

  changeStatus(accountId:string, type:'products'|'courses', id:string, input:Record<string,unknown>, remove=false){
    this.object(input,remove?['expectedUpdatedAt']:['expectedUpdatedAt','status']);
    const status=remove?undefined:this.status(input);
    return this.db.serializable(async tx=>{
      const organization=await this.providerScope(tx,accountId);
      const before=type==='products'?await tx.storeProduct.findFirst({where:{id,organizationId:organization.id}}):await tx.storeCourseOffer.findFirst({where:{id,organizationId:organization.id}});
      if(!before)throw new NotFoundException('العرض غير موجود في المركز.');
      this.checkRevision(before,input.expectedUpdatedAt);
      if(remove){
        if(type==='products' && (await tx.storeStockTransfer.count({where:{productId:id}})||await tx.storeStockCount.count({where:{productId:id}})))throw new ConflictException('يرتبط المنتج بسجل حركة مخزون. يمكنك إيقاف عرضه.');
        const used=type==='products'?await tx.storeOrderItem.count({where:{productId:id}}):await tx.trainingEnrollment.count({where:{storeCourseOfferId:id}});
        if(before.status==='ACTIVE'||used)throw new ConflictException('أوقف العرض أولًا. العروض المرتبطة بطلبات أو تسجيلات تُحفظ ولا تُحذف.');
        if(type==='products')await tx.storeProduct.delete({where:{id}});else await tx.storeCourseOffer.delete({where:{id}});
      }else{
        if(type==='courses'&&status==='ACTIVE'&&'startsAt' in before&&before.startsAt<=new Date())throw new ConflictException('لا يمكن نشر دورة بدأ موعدها.');
        if(type==='products')await tx.storeProduct.update({where:{id},data:{status,updatedAt:new Date(Math.max(Date.now(),before.updatedAt.getTime()+1))}});else await tx.storeCourseOffer.update({where:{id},data:{status,updatedAt:new Date(Math.max(Date.now(),before.updatedAt.getTime()+1))}});
      }
      await this.audited(tx,accountId,organization.id,type==='products'?'StoreProduct':'StoreCourseOffer',id,remove?'STORE_OFFER_DELETED':'STORE_OFFER_STATUS_CHANGED');
      return {id,deleted:remove,...(!remove?{status}:{}),existingOrdersPreserved:true};
    });
  }

  async publicCourses(){
    const policy=await trainingOperationalPolicy(this.db);
    const rows=await this.db.storeCourseOffer.findMany({where:{status:'ACTIVE',startsAt:{gt:new Date()},organization:{kind:'DIVE_CENTER',status:'ACTIVE'}},orderBy:{startsAt:'asc'},include:{organization:{select:{displayName:true}},_count:{select:{enrollments:{where:{status:{not:'CANCELLED'}}}}}}});
    return rows.map(({_count,saleDetails,...row})=>({...row,...priceActivity(row.priceMinor,saleDetails),bookingPolicy:{capacityLimit:policy.capacityLimit?'ENABLED':'DISABLED'},remainingSeats:Math.max(0,row.capacity-_count.enrollments)}));
  }

  enroll(accountId:string,courseId:string){
    const occurrence = this.createEnrollmentOccurrence();
    return this.db.serializable(tx=>this.enrollInTransaction(tx,accountId,courseId,occurrence));
  }

  createEnrollmentOccurrence(){
    return { enrollmentId: randomUUID(), recordedAt: new Date().toISOString() };
  }

  /** Creates the original enrollment using the same capacity and policy checks. */
  async enrollInTransaction(tx:Prisma.TransactionClient,accountId:string,courseId:string,occurrence:{readonly enrollmentId:string;readonly recordedAt:string}){
    const { enrollmentId, recordedAt } = occurrence;
      const account=await tx.account.findFirst({where:{id:accountId,status:'ACTIVE'},select:{id:true}});
      if(!account)throw new ForbiddenException('يتطلب التسجيل حسابًا نشطًا.');
      const course=await tx.storeCourseOffer.findFirst({where:{id:courseId,status:'ACTIVE',startsAt:{gt:new Date()},organization:{kind:'DIVE_CENTER',status:'ACTIVE'}},include:{organization:{select:{id:true,displayName:true,legalName:true,registrationNumber:true,address:true}}}});
      if(!course)throw new NotFoundException('الدورة غير متاحة للتسجيل.');
      const existing=await tx.trainingEnrollment.findFirst({where:{storeCourseOfferId:courseId,studentAccountId:accountId,status:{not:'CANCELLED'}}});
      if(existing)return existing;
      const count=await tx.trainingEnrollment.count({where:{storeCourseOfferId:courseId,status:{not:'CANCELLED'}}});
      const policy=await trainingOperationalPolicy(tx);
      if(policy.capacityLimit&&count>=course.capacity)throw new ConflictException('اكتملت مقاعد الدورة.');
      const offer=priceActivity(course.priceMinor,course.saleDetails,new Date(recordedAt));
      let contractSnapshot;
      try {
        contractSnapshot = createCommerceContractSnapshot({
          sourceKind:'TRAINING_ENROLLMENT',sourceId:enrollmentId,parentId:null,offeringId:course.id,
          customerAccountId:accountId,organizationId:course.organizationId,organization:course.organization,
          kind:'COURSE',title:course.title,quantity:1,unitPriceMinor:offer.priceMinor,currency:course.currency,recordedAt,
          originalStartsAt:course.startsAt.toISOString(),originalEndsAt:course.endsAt.toISOString(),
        });
      } catch {
        throw new BadRequestException('بيانات شروط الدورة غير مكتملة أو غير صالحة.');
      }
      const enrollment=await tx.trainingEnrollment.create({data:{id:enrollmentId,studentAccountId:accountId,courseCode:course.courseCode,centerOrganizationId:course.organizationId,storeCourseOfferId:course.id,status:'PENDING',metadata:{source:'UNIFIED_STORE',title:course.title,priceMinor:offer.priceMinor,...(offer.discountActive?{listPriceMinor:offer.listPriceMinor}:{}),currency:course.currency,startsAt:course.startsAt.toISOString(),endsAt:course.endsAt.toISOString(),locationName:course.locationName,financialActionExecuted:false,operationalPolicy:policy,contractSnapshot}}});
      await this.audited(tx,accountId,course.organizationId,'TrainingEnrollment',enrollment.id,'STORE_COURSE_ENROLLED');
      return enrollment;
  }
}
