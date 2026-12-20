import { fail } from '../marketplace/validation'
export function pageOptions(page:unknown,id?:unknown){
  if(page!==undefined&&(typeof page!=='string'||!/^\d{1,5}$/.test(page)||Number(page)<1))return fail(400,'Halaman tidak valid')
  if(id!==undefined&&(typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id)))return fail(400,'ID tidak valid')
  const current=id?1:Number(page??1),limit=25
  return {page:current,limit,skip:(current-1)*limit,take:limit+1,id:id as string|undefined}
}
export const orderBy=[{createdAt:'desc' as const},{id:'desc' as const}]
export function paged<T>(items:T[],p:ReturnType<typeof pageOptions>){return {items:items.slice(0,p.limit),page:p.page,hasMore:items.length>p.limit}}
