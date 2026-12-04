import {PrismaClient} from '@prisma/client';
import {createHmac,randomUUID} from 'node:crypto';

const db=new PrismaClient();
const base=process.env.MARINE_TRIPS_E2E_BASE_URL||'http://127.0.0.1:3101/api/v1';
const secret=process.env.JWT_SECRET;if(!secret)throw new Error('JWT_SECRET required');
const suffix=Date.now().toString(),enc=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
const tokenFor=id=>{const now=Math.floor(Date.now()/1000),body=enc({alg:'HS256',typ:'JWT'})+'.'+enc({sub:id,iat:now,exp:now+900});return body+'.'+createHmac('sha256',secret).update(body).digest('base64url');};
const headers=token=>({authorization:'Bearer '+token,'content-type':'application/json'});
const expectOk=async response=>{const body=await response.json().catch(()=>null);if(!response.ok)throw new Error('HTTP '+response.status+': '+JSON.stringify(body));return body};
const people=[],accounts=[],roles=[],organizations=[],memberships=[],bookings=[];let trip=null,marineAsset=null;
try{
 for(const name of ['owner','other']){const person=await db.person.create({data:{firstName:name,lastName:'MarineTripsE2E'}});people.push(person);const account=await db.account.create({data:{personId:person.id,email:'marine-trips-'+name+'-'+suffix+'@example.invalid',passwordHash:'e2e',status:'ACTIVE',emailVerifiedAt:new Date()}});accounts.push(account);roles.push(await db.roleAssignment.create({data:{accountId:account.id,role:'BOAT_OWNER',status:'ACTIVE',activeAt:new Date(),scope:{purpose:'MARINE_TRIPS_E2E'}}}));}
 const owner=accounts[0],other=accounts[1];
 for(const [account,label] of [[owner,'Owner'],[other,'Other']]){const organization=await db.organization.create({data:{displayName:'Marine Trips '+label+' '+suffix,kind:'MARINE_OPERATOR',status:'ACTIVE',ownerId:account.id}});organizations.push(organization);memberships.push(await db.organizationMember.create({data:{organizationId:organization.id,accountId:account.id,role:'OWNER',status:'ACTIVE'}}));}
 const ownerToken=tokenFor(owner.id),otherToken=tokenFor(other.id);
 let response=await fetch(base+'/marine-operations/trips/mine');if(response.status!==401)throw new Error('Anonymous marine trip list expected 401, got '+response.status);
 const payload={organizationId:organizations[0].id,title:'Marine draft '+suffix,startsAt:new Date(Date.now()+7*86400000).toISOString(),endsAt:new Date(Date.now()+7*86400000+3600000).toISOString(),capacity:8,pricePerSeatMinor:12500,locationName:'Test harbor',latitude:24.7136,longitude:46.6753,requestId:randomUUID()};
 response=await fetch(base+'/marine-operations/trips',{method:'POST',headers:headers(ownerToken),body:JSON.stringify({...payload,organizationId:organizations[1].id})});if(response.status!==403)throw new Error('Foreign organization draft creation expected 403, got '+response.status);
 trip=await expectOk(await fetch(base+'/marine-operations/trips',{method:'POST',headers:headers(ownerToken),body:JSON.stringify(payload)}));
 if(trip.status!=='DRAFT'||trip.organizationId!==organizations[0].id||trip.price?.pricePerSeatMinor!==payload.pricePerSeatMinor||trip.location?.locationName!==payload.locationName)throw new Error('Marine draft fields were not persisted.');
 let mine=await expectOk(await fetch(base+'/marine-operations/trips/mine',{headers:headers(ownerToken)}));if(!mine.some(row=>row.id===trip.id)||mine.some(row=>row.organizationId===organizations[1].id))throw new Error('Marine trip list crossed organization scope.');
 const foreign=await expectOk(await fetch(base+'/marine-operations/trips/mine',{headers:headers(otherToken)}));if(foreign.some(row=>row.id===trip.id)||foreign.some(row=>row.organizationId===organizations[0].id))throw new Error('Another operator read a foreign trip.');
 const replay=await expectOk(await fetch(base+'/marine-operations/trips',{method:'POST',headers:headers(ownerToken),body:JSON.stringify(payload)}));if(replay.id!==trip.id)throw new Error('Identical create retry did not return the saved draft.');
 response=await fetch(base+'/marine-operations/trips',{method:'POST',headers:headers(ownerToken),body:JSON.stringify({...payload,title:'Conflicting retry'})});if(response.status!==409)throw new Error('Conflicting create retry expected 409, got '+response.status);
 await db.$executeRaw`DELETE FROM "TripOperationalLocation" WHERE "tripId"::text=${trip.id}`;await db.operationalSetting.deleteMany({where:{key:'trip-price:'+trip.id}});
 response=await fetch(base+'/marine-operations/trips/'+trip.id+'/publish',{method:'POST',headers:headers(ownerToken),body:JSON.stringify({expectedUpdatedAt:trip.updatedAt})});if(response.status!==404)throw new Error('Publish without price/location expected 404, got '+response.status);
 const {requestId,...editPayload}=payload;
 const revised=await expectOk(await fetch(base+'/marine-operations/trips/'+trip.id,{method:'PATCH',headers:headers(ownerToken),body:JSON.stringify({...editPayload,expectedUpdatedAt:trip.updatedAt})}));
 response=await fetch(base+'/marine-operations/trips/'+trip.id,{method:'PATCH',headers:headers(ownerToken),body:JSON.stringify({...editPayload,title:'Stale revision',expectedUpdatedAt:trip.updatedAt})});if(response.status!==409)throw new Error('Stale trip update expected 409, got '+response.status);
 response=await fetch(base+'/marine-operations/trips/'+trip.id,{method:'PATCH',headers:headers(otherToken),body:JSON.stringify({...editPayload,organizationId:organizations[1].id,expectedUpdatedAt:revised.updatedAt})});if(response.status!==404)throw new Error('Cross-organization trip edit expected 404, got '+response.status);
 response=await fetch(base+'/marine-operations/trips/'+trip.id+'/publish',{method:'POST',headers:headers(ownerToken),body:JSON.stringify({expectedUpdatedAt:revised.updatedAt})});if(response.status!==404)throw new Error('Operators cannot open direct bookings.');
 // Historical open operator-owned trips remain readable, but no longer bookable.
 trip=await db.trip.update({where:{id:trip.id},data:{status:'OPEN'}});
 response=await fetch(base+'/trips/'+trip.id+'/bookings',{method:'POST',headers:headers(ownerToken),body:JSON.stringify({seats:1})});if(response.status!==409)throw new Error('Direct operator trip must reject new bookings.');
 if(await db.safetyChecklist.count({where:{tripId:trip.id}})!==0)throw new Error('Publishing must not create safety approval.');
 const reviews=await db.$queryRaw`SELECT "status" FROM "TripWeatherReview" WHERE "tripId"::text=${trip.id}`;if(reviews.some(row=>row.status==='APPROVED'))throw new Error('Publishing must not approve weather review.');
 const customerPerson=await db.person.create({data:{firstName:'MarineBooking',lastName:'Customer'}});people.push(customerPerson);const customer=await db.account.create({data:{personId:customerPerson.id,email:'marine-booking-customer-'+suffix+'@example.invalid',passwordHash:'e2e',status:'ACTIVE',emailVerifiedAt:new Date()}});accounts.push(customer);const booking=await db.booking.create({data:{tripId:trip.id,accountId:customer.id,status:'PENDING',seats:2}});bookings.push(booking.id);
 marineAsset=await db.marineAsset.create({data:{organizationId:organizations[0].id,name:'SYNTHETIC RESERVED PASSENGER BOAT',assetType:'DIVE_BOAT',passengerCapacity:8,status:'DRAFT'}});
 await db.trip.update({where:{id:trip.id},data:{marineAssetId:marineAsset.id}});
 await db.bookingParticipant.createMany({data:[
  {bookingId:booking.id,accountId:customer.id,fullName:'MarineBooking Customer',eligibilityStatus:'PENDING'},
  {bookingId:booking.id,accountId:null,fullName:'مشارك 2 - البيانات غير مكتملة',eligibilityStatus:'PENDING'}
 ]});
 const list=await expectOk(await fetch(base+'/marine-operations/trips/'+trip.id+'/bookings?status=PENDING&page=1&pageSize=20',{headers:headers(ownerToken)}));if(list.total!==1||list.items.length!==1||list.items[0].id!==booking.id||list.items[0].customerName!=='MarineBooking Customer')throw new Error('Marine trip booking list did not return its scoped reservation.');
 const detail=await expectOk(await fetch(base+'/marine-operations/trips/'+trip.id+'/bookings/'+booking.id,{headers:headers(ownerToken)}));if(detail.booking?.id!==booking.id||detail.booking.status!=='PENDING'||!Array.isArray(detail.participants)||!Array.isArray(detail.blockers)||'actions'in detail||'stateToken'in detail)throw new Error('Marine trip booking detail leaked action controls or omitted required read-only fields.');
 response=await fetch(base+'/marine-operations/trips/'+trip.id+'/bookings',{headers:headers(otherToken)});if(response.status!==404)throw new Error('Foreign marine organization booking list expected 404, got '+response.status);
 response=await fetch(base+'/marine-operations/trips/'+trip.id+'/bookings/'+booking.id,{headers:headers(otherToken)});if(response.status!==404)throw new Error('Foreign marine organization booking detail expected 404, got '+response.status);
 response=await fetch(base+'/marine-operations/trips/'+trip.id+'/bookings?tripId=foreign-trip',{headers:headers(ownerToken)});if(response.status!==400)throw new Error('Mismatched query tripId expected 400, got '+response.status);
 const addPassengerPath=base+'/marine-operations/trips/'+trip.id+'/bookings/'+booking.id+'/passengers';
 const draftPassenger={fullName:'Synthetic Second Tourist',expectedBookingUpdatedAt:booking.updatedAt.toISOString()};
 response=await fetch(addPassengerPath,{method:'POST',headers:headers(otherToken),body:JSON.stringify(draftPassenger)});
 if(response.status!==404)throw new Error('Foreign operator passenger add must be scoped to its own boat.');
 response=await fetch(addPassengerPath,{method:'POST',headers:headers(ownerToken),body:JSON.stringify({...draftPassenger,seats:99})});
 if(response.status!==400)throw new Error('Passenger draft cannot inject extra seats.');
 const added=await expectOk(await fetch(addPassengerPath,{method:'POST',headers:headers(ownerToken),body:JSON.stringify(draftPassenger)}));
 if(added.fullName!=='Synthetic Second Tourist'||added.status!=='PENDING'||added.seats!==2||!added.requiresTravelerConsent||added.financialActionExecuted)
  throw new Error('Owner passenger entry must remain pending and nonfinancial.');
 const participants=await db.bookingParticipant.findMany({where:{bookingId:booking.id},orderBy:{createdAt:'asc'}});
 if(participants.length!==2||!participants.some(p=>p.fullName==='Synthetic Second Tourist'&&p.eligibilityStatus==='PENDING'))
  throw new Error('Existing reserved seat was not filled exactly once.');
 const unchanged=await db.booking.findUniqueOrThrow({where:{id:booking.id}});
 if(unchanged.seats!==2||unchanged.status!=='PENDING')throw new Error('Passenger naming may not change booking seats or status.');
 response=await fetch(addPassengerPath,{method:'POST',headers:headers(ownerToken),body:JSON.stringify(draftPassenger)});
 if(response.status!==409)throw new Error('Stale passenger draft request expected 409.');
 response=await fetch(addPassengerPath,{method:'POST',headers:headers(ownerToken),
  body:JSON.stringify({fullName:'Unreserved Third Tourist',expectedBookingUpdatedAt:unchanged.updatedAt.toISOString()})});
 if(response.status!==409)throw new Error('No free reserved seat should reject a third passenger.');
 console.log('Marine passenger draft HTTP/DB checks passed: private owner scope, reserved seat bound, unchanged booking price and pending eligibility.');
 response=await fetch(base+'/marine-operations/trips/'+trip.id+'/publish',{method:'POST',headers:headers(ownerToken),body:JSON.stringify({expectedUpdatedAt:trip.updatedAt})});if(response.status!==404)throw new Error('Republishing an open trip expected 404, got '+response.status);
 await db.roleAssignment.update({where:{id:roles[0].id},data:{status:'SUSPENDED'}});response=await fetch(base+'/marine-operations/trips/mine',{headers:headers(ownerToken)});if(response.status!==403)throw new Error('Suspended BOAT_OWNER role expected 403, got '+response.status);
 console.log('Marine trip management HTTP/DB checks passed: role and organization isolation, read-only scoped booking lists/details, idempotent drafts, stale revisions, price/location publish gates and independent safety/weather approval.');
}finally{
 if(bookings.length){const ownIds=(await db.bookingParticipant.findMany({where:{bookingId:{in:bookings}},select:{id:true}}).catch(()=>[])).map(row=>row.id);if(ownIds.length)await db.auditEvent.deleteMany({where:{action:'MARINE_PASSENGER_NAME_DRAFTED',resource:'BookingParticipant',resourceId:{in:ownIds}}}).catch(()=>{});await db.bookingParticipant.deleteMany({where:{bookingId:{in:bookings}}}).catch(()=>{});await db.payment.deleteMany({where:{bookingId:{in:bookings}}}).catch(()=>{});await db.booking.deleteMany({where:{id:{in:bookings}}}).catch(()=>{});}if(trip){await db.booking.deleteMany({where:{tripId:trip.id}}).catch(()=>{});await db.safetyChecklist.deleteMany({where:{tripId:trip.id}}).catch(()=>{});await db.$executeRaw`DELETE FROM "TripOperationalLocation" WHERE "tripId"::text=${trip.id}`.catch(()=>{});await db.$executeRaw`DELETE FROM "TripWeatherReview" WHERE "tripId"::text=${trip.id}`.catch(()=>{});await db.operationalSetting.deleteMany({where:{key:'trip-price:'+trip.id}}).catch(()=>{});await db.auditEvent.deleteMany({where:{resource:'Trip',resourceId:trip.id}}).catch(()=>{});await db.trip.deleteMany({where:{id:trip.id}}).catch(()=>{});if(marineAsset)await db.marineAsset.deleteMany({where:{id:marineAsset.id}}).catch(()=>{});}
 for(const membership of memberships)await db.organizationMember.deleteMany({where:{id:membership.id}}).catch(()=>{});for(const organization of organizations)await db.organization.deleteMany({where:{id:organization.id}}).catch(()=>{});for(const role of roles)await db.roleAssignment.deleteMany({where:{id:role.id}}).catch(()=>{});for(const account of accounts){await db.session.deleteMany({where:{accountId:account.id}}).catch(()=>{});await db.account.deleteMany({where:{id:account.id}}).catch(()=>{});}for(const person of people)await db.person.deleteMany({where:{id:person.id}}).catch(()=>{});await db.$disconnect();
}
