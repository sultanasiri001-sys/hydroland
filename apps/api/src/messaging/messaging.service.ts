import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DatabaseService } from '../database/database.service';
import { NotificationsService } from '../notifications/notifications.service';

type CreateConversationInput={participantAccountIds?:unknown;title?:unknown};
type SendMessageInput={kind?:unknown;body?:unknown;mediaUrl?:unknown;durationSec?:unknown};
type ConversationRow={id:string;title:string|null;createdByAccountId:string;createdAt:Date;updatedAt:Date};
type ParticipantRow={conversationId:string;accountId:string;email:string;firstName:string;lastName:string;joinedAt:Date;lastReadAt:Date|null};
type MessageRow={id:string;conversationId:string;senderAccountId:string;withdrawnAt:Date|null;senderEmail:string;senderFirstName:string;senderLastName:string;kind:'TEXT'|'VOICE';body:string|null;mediaUrl:string|null;durationSec:number|null;createdAt:Date};

@Injectable()
export class MessagingService {
  constructor(private readonly db:DatabaseService,private readonly notifications:NotificationsService){}

  // Match the deployed key type without casting indexed columns. Production
  // uses UUID keys; the canonical migration uses text keys. Values stay bound.
  private accountKey(id:string){return Prisma.sql`(jsonb_populate_record(NULL::"Account",jsonb_build_object('id',${id}::text)))."id"`;}
  private conversationKey(id:string){return Prisma.sql`(jsonb_populate_record(NULL::"Conversation",jsonb_build_object('id',${id}::text)))."id"`;}
  private messageKey(id:string){return Prisma.sql`(jsonb_populate_record(NULL::"Message",jsonb_build_object('id',${id}::text)))."id"`;}

  async listConversations(accountId:string){
    const conversations=await this.db.$queryRaw<ConversationRow[]>(Prisma.sql`
      SELECT c."id",c."title",c."createdByAccountId",c."createdAt",c."updatedAt"
      FROM "Conversation" c
      INNER JOIN "ConversationParticipant" cp ON cp."conversationId"=c."id"
      WHERE cp."accountId"=${this.accountKey(accountId)}
      ORDER BY COALESCE((SELECT MAX(m."createdAt") FROM "Message" m WHERE m."conversationId"=c."id"),c."createdAt") DESC
      LIMIT 100
    `);
    if(!conversations.length)return[];
    return Promise.all(conversations.map(async conversation=>{
      const participants=await this.participants(conversation.id);
      const latest=(await this.db.$queryRaw<MessageRow[]>(Prisma.sql`
        SELECT m."id",m."conversationId",m."senderAccountId",a."email" AS "senderEmail",p."firstName" AS "senderFirstName",p."lastName" AS "senderLastName",m."withdrawnAt",EXISTS(SELECT 1 FROM "PrivateMessageAudio" audio WHERE audio."messageId"=m.id AND m."withdrawnAt" IS NULL) AS "privateAudio",m."kind",CASE WHEN m."withdrawnAt" IS NULL THEN m."body" ELSE NULL END AS "body",m."mediaUrl",m."durationSec",m."createdAt"
        FROM "Message" m JOIN "Account" a ON a."id"=m."senderAccountId" JOIN "Person" p ON p."id"=a."personId"
        WHERE m."conversationId"=${this.conversationKey(conversation.id)} ORDER BY m."createdAt" DESC,m."id" DESC LIMIT 1
      `))[0]??null;
      return{...conversation,participants,latestMessage:latest};
    }));
  }

  async createConversation(accountId:string,input:CreateConversationInput){
    const participantIds=this.participantIds(input.participantAccountIds,accountId);
    const title=this.title(input.title);
    const allIds=[accountId,...participantIds];
    const valid=await this.db.$queryRaw<Array<{id:string}>>(Prisma.sql`
      SELECT "id" FROM "Account" WHERE "id" IN (${Prisma.join(allIds.map(id=>this.accountKey(id)))}) AND "status"='ACTIVE' AND "emailVerifiedAt" IS NOT NULL
    `);
    if(valid.length!==allIds.length)throw new BadRequestException('One or more participant accounts are unavailable.');
    const conversationId=await this.db.serializable(async tx=>{
      const rows=await tx.$queryRaw<Array<{id:string}>>(Prisma.sql`
        INSERT INTO "Conversation" ("title","createdByAccountId") VALUES (${title},${this.accountKey(accountId)}) RETURNING "id"
      `);
      const id=rows[0]?.id;if(!id)throw new Error('Conversation creation failed.');
      for(const participantId of allIds){
        await tx.$executeRaw(Prisma.sql`INSERT INTO "ConversationParticipant" ("conversationId","accountId") VALUES (${this.conversationKey(id)},${this.accountKey(participantId)})`);
      }
      return id;
    });
    return this.getConversation(accountId,conversationId);
  }

  async getConversation(accountId:string,conversationId:string){
    await this.requireParticipant(accountId,conversationId);
    const conversation=(await this.db.$queryRaw<ConversationRow[]>(Prisma.sql`
      SELECT "id","title","createdByAccountId","createdAt","updatedAt" FROM "Conversation" WHERE "id"=${this.conversationKey(conversationId)} LIMIT 1
    `))[0];
    if(!conversation)throw new NotFoundException('Conversation not found.');
    const [participants,page]=await Promise.all([this.participants(conversationId),this.messages(accountId,conversationId)]);
    return{...conversation,participants,...page};
  }

  // The cursor is the oldest message ID in the previous page. Resolve its
  // (createdAt,id) boundary in PostgreSQL, not a JS Date, to retain microseconds
  // and support both deployed UUID keys and canonical text keys.
  // `through` includes a previously loaded newest message, so a client can
  // revalidate its bounded history without chasing newly arriving messages.
  async listMessages(accountId:string,conversationId:string,before?:unknown,through?:unknown){
    await this.requireParticipant(accountId,conversationId);
    if(before!==undefined&&through!==undefined)throw new BadRequestException('Choose one message history cursor.');
    const cursor=through===undefined?before:through;
    if(cursor!==undefined){
      if(typeof cursor!=='string')throw new BadRequestException('Invalid message history cursor.');
      this.requireIdentifier(cursor);
      const anchor=await this.db.$queryRaw<Array<{ok:number}>>(Prisma.sql`
        SELECT 1 AS "ok" FROM "Message" WHERE "conversationId"=${this.conversationKey(conversationId)} AND "id"=${this.messageKey(cursor)} LIMIT 1
      `);
      if(!anchor.length)throw new BadRequestException('Invalid message history cursor.');
    }
    return this.messages(accountId,conversationId,cursor as string|undefined,through!==undefined);
  }

  async sendMessage(accountId:string,conversationId:string,input:SendMessageInput){
    await this.requireParticipant(accountId,conversationId);
    const payload=this.messagePayload(input);
    const rows=await this.db.$queryRaw<Array<{id:string}>>(Prisma.sql`
      INSERT INTO "Message" ("conversationId","senderAccountId","kind","body","mediaUrl","durationSec")
      VALUES (${this.conversationKey(conversationId)},${this.accountKey(accountId)},${payload.kind},${payload.body},${payload.mediaUrl},${payload.durationSec}) RETURNING "id"
    `);
    const messageId=rows[0]?.id;if(!messageId)throw new Error('Message creation failed.');
    await this.db.$executeRaw(Prisma.sql`UPDATE "Conversation" SET "updatedAt"=NOW() WHERE "id"=${this.conversationKey(conversationId)}`);
    const recipients=await this.db.$queryRaw<Array<{accountId:string}>>(Prisma.sql`
      SELECT "accountId" FROM "ConversationParticipant" WHERE "conversationId"=${this.conversationKey(conversationId)} AND "accountId"<>${this.accountKey(accountId)}
    `);
    await Promise.allSettled(recipients.map(row=>this.notifications.notify(row.accountId,'MESSAGE_RECEIVED',{conversationId,messageId,kind:payload.kind})));
    return this.messageById(messageId);
  }

  async markRead(accountId:string,conversationId:string){
    await this.requireParticipant(accountId,conversationId);
    await this.db.$executeRaw(Prisma.sql`
      UPDATE "ConversationParticipant" SET "lastReadAt"=NOW() WHERE "conversationId"=${this.conversationKey(conversationId)} AND "accountId"=${this.accountKey(accountId)}
    `);
    return{conversationId,status:'READ'};
  }

  private async requireParticipant(accountId:string,conversationId:string){
    this.requireIdentifier(conversationId);
    const rows=await this.db.$queryRaw<Array<{ok:number}>>(Prisma.sql`
      SELECT 1 AS "ok" FROM "ConversationParticipant" WHERE "conversationId"=${this.conversationKey(conversationId)} AND "accountId"=${this.accountKey(accountId)} LIMIT 1
    `);
    if(!rows.length)throw new ForbiddenException('Conversation access denied.');
  }

  private participants(conversationId:string){return this.db.$queryRaw<ParticipantRow[]>(Prisma.sql`
    SELECT cp."conversationId",cp."accountId",a."email",p."firstName",p."lastName",cp."joinedAt",cp."lastReadAt"
    FROM "ConversationParticipant" cp JOIN "Account" a ON a."id"=cp."accountId" JOIN "Person" p ON p."id"=a."personId"
    WHERE cp."conversationId"=${this.conversationKey(conversationId)} ORDER BY cp."joinedAt" ASC
  `)}

  private async messages(accountId:string,conversationId:string,before?:string,inclusive=false){
    const boundary=before===undefined?Prisma.empty:Prisma.sql`
      AND (m."createdAt",m."id") ${inclusive?Prisma.sql`<=`:Prisma.sql`<`} (
        SELECT anchor."createdAt",anchor."id" FROM "Message" anchor
        WHERE anchor."conversationId"=${this.conversationKey(conversationId)} AND anchor."id"=${this.messageKey(before)}
      )
    `;
    const rows=await this.db.$queryRaw<MessageRow[]>(Prisma.sql`
      SELECT m."id",m."conversationId",m."senderAccountId",a."email" AS "senderEmail",p."firstName" AS "senderFirstName",p."lastName" AS "senderLastName",m."withdrawnAt",EXISTS(SELECT 1 FROM "PrivateMessageAudio" audio WHERE audio."messageId"=m.id AND m."withdrawnAt" IS NULL) AS "privateAudio",m."kind",CASE WHEN m."withdrawnAt" IS NULL THEN m."body" ELSE NULL END AS "body",m."mediaUrl",m."durationSec",m."createdAt"
      FROM "Message" m JOIN "Account" a ON a."id"=m."senderAccountId" JOIN "Person" p ON p."id"=a."personId"
      WHERE m."conversationId"=${this.conversationKey(conversationId)}
        AND EXISTS (SELECT 1 FROM "ConversationParticipant" cp WHERE cp."conversationId"=m."conversationId" AND cp."accountId"=${this.accountKey(accountId)})
        ${boundary}
      ORDER BY m."createdAt" DESC,m."id" DESC LIMIT 201
    `);
    const hasMore=rows.length>200,messages=rows.slice(0,200).reverse();
    return{messages,hasMore,olderCursor:hasMore?messages[0].id:null};
  }

  private async messageById(messageId:string){const row=(await this.db.$queryRaw<MessageRow[]>(Prisma.sql`
    SELECT m."id",m."conversationId",m."senderAccountId",a."email" AS "senderEmail",p."firstName" AS "senderFirstName",p."lastName" AS "senderLastName",m."withdrawnAt",EXISTS(SELECT 1 FROM "PrivateMessageAudio" audio WHERE audio."messageId"=m.id AND m."withdrawnAt" IS NULL) AS "privateAudio",m."kind",CASE WHEN m."withdrawnAt" IS NULL THEN m."body" ELSE NULL END AS "body",m."mediaUrl",m."durationSec",m."createdAt"
    FROM "Message" m JOIN "Account" a ON a."id"=m."senderAccountId" JOIN "Person" p ON p."id"=a."personId" WHERE m."id"=${this.messageKey(messageId)} LIMIT 1
  `))[0];if(!row)throw new NotFoundException('Message not found.');return row;}

  private requireIdentifier(value:string){
    if(typeof value!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))throw new BadRequestException('Invalid messaging identifier.');
  }
  private participantIds(value:unknown,accountId:string){
    if(!Array.isArray(value)||!value.length||value.length>20)throw new BadRequestException('participantAccountIds must contain 1-20 accounts.');
    const ids=[...new Set(value.map(v=>typeof v==='string'?v.trim():'').filter(Boolean))].filter(id=>id!==accountId);
    if(!ids.length)throw new BadRequestException('At least one other participant is required.');
    for(const id of ids)this.requireIdentifier(id);
    return ids;
  }
  private title(value:unknown){if(value===undefined||value===null||value==='')return null;if(typeof value!=='string')throw new BadRequestException('title must be text.');const title=value.trim();if(!title||title.length>120)throw new BadRequestException('title must be 1-120 characters.');return title;}
  private messagePayload(input:SendMessageInput){
    const kind=input.kind===undefined?'TEXT':String(input.kind).toUpperCase();
    if(kind==='TEXT'){
      if(typeof input.body!=='string')throw new BadRequestException('Text message body is required.');const body=input.body.trim();if(!body||body.length>4000)throw new BadRequestException('Text message must be 1-4000 characters.');
      return{kind:'TEXT',body,mediaUrl:null,durationSec:null};
    }
    if(kind==='VOICE'){
      if(typeof input.mediaUrl!=='string'||!/^https:\/\/\S+$/.test(input.mediaUrl.trim()))throw new BadRequestException('Voice message requires an HTTPS mediaUrl.');
      const durationSec=Number(input.durationSec);if(!Number.isInteger(durationSec)||durationSec<1||durationSec>600)throw new BadRequestException('Voice durationSec must be 1-600.');
      return{kind:'VOICE',body:null,mediaUrl:input.mediaUrl.trim(),durationSec};
    }
    throw new BadRequestException('Unsupported message kind.');
  }
}
