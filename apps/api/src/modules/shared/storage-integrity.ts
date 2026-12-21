import type {Prisma} from '../../generated/prisma/client'
const requiredKeys=new Set(['audit_entries_actor_id_fkey','campus_profiles_user_id_fkey','cart_items_buyer_id_fkey','cart_items_variant_id_fkey','delivery_zones_vendor_id_fkey','inventory_movements_variant_id_fkey','notifications_order_id_fkey','notifications_ticket_id_fkey','notifications_user_id_fkey','order_items_order_id_fkey','order_items_variant_id_fkey','order_messages_order_id_fkey','order_messages_sender_id_fkey','order_payments_order_id_fkey','order_status_histories_order_id_fkey','orders_buyer_id_fkey','orders_vendor_id_fkey','payment_submissions_order_id_fkey','print_documents_order_id_fkey','print_order_details_order_id_fkey','print_services_vendor_id_fkey','product_images_product_id_fkey','product_variants_product_id_fkey','products_category_id_fkey','products_vendor_id_fkey','sessions_user_id_fkey','support_tickets_order_id_fkey','support_tickets_user_id_fkey','vendor_checkout_settings_vendor_id_fkey','vendors_user_id_fkey','verification_tokens_user_id_fkey','wishlist_items_buyer_id_fkey','wishlist_items_product_id_fkey','product_reviews_order_id_fkey','product_reviews_product_id_fkey','print_reviews_order_id_fkey','print_reviews_service_id_fkey','vouchers_vendor_id_fkey','orders_voucher_id_fkey'])
const requiredTables=['_prisma_migrations','app_settings','users','campus_profiles','vendors','sessions','verification_tokens','categories','products','product_images','product_variants','inventory_movements','cart_items','orders','order_items','order_status_histories','vendor_checkout_settings','delivery_zones','order_payments','print_services','print_order_details','print_documents','order_messages','support_tickets','notifications','audit_entries','payment_submissions','wishlist_items','product_reviews','print_reviews','vouchers']
type Reader=Pick<Prisma.TransactionClient,'$queryRaw'>
export async function assertTransactionalSchema(db:Reader){
 const [flags]=await db.$queryRaw<{globalChecks:bigint;sessionChecks:bigint}[]>`SELECT @@GLOBAL.foreign_key_checks AS globalChecks, @@SESSION.foreign_key_checks AS sessionChecks`
 const tables=await db.$queryRaw<{name:string;engine:string}[]>`SELECT CAST(TABLE_NAME AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS name, CAST(ENGINE AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS engine FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE'`
 const relations=await db.$queryRaw<{name:string}[]>`SELECT CAST(CONSTRAINT_NAME AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS name FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE()`
 const map=new Map(tables.map(t=>[t.name,t.engine])),keys=new Set(relations.map(r=>r.name))
 if(!flags||Number(flags.globalChecks)!==1||Number(flags.sessionChecks)!==1||requiredTables.some(t=>map.get(t)!=='InnoDB')||tables.some(t=>t.engine!=='InnoDB')||[...requiredKeys].some(k=>!keys.has(k)))throw Error('MySQL schema requires InnoDB and enforced foreign keys')
}
export function schemaGate(db:()=>Reader,extra?:()=>Promise<void>){
 let validUntil=0,pending:Promise<void>|undefined
 return async()=>{
   if(Date.now()<validUntil)return
   if(!pending)pending=Promise.resolve().then(()=>assertTransactionalSchema(db())).then(()=>extra?.()).then(()=>{validUntil=Date.now()+30000}).finally(()=>{pending=undefined})
   await pending
 }
}
