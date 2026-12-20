type ErrorRecord=Record<string,unknown>
function object(v:unknown):ErrorRecord{return v!==null&&typeof v==='object'?v as ErrorRecord:{}}
export function transactionErrorDetails(error:unknown){
 const e=object(error),meta=object(e.meta),driver=object(meta.driverAdapterError),cause=object(driver.cause),directCause=object(e.cause)
 // Prisma 7's JS driver wraps raw-query errors as P2010 and puts MySQL's
 // original code in meta.driverAdapterError.cause rather than meta.code.
 const codes=[e.code,e.errno,meta.code,cause.originalCode,cause.code,directCause.originalCode,directCause.code]
  .filter(v=>typeof v==='string'||typeof v==='number').map(String)
 const kinds=[cause.kind,directCause.kind].filter(v=>typeof v==='string')
 return {codes,kinds}
}
export function isTransactionConflict(error:unknown){
 const e=object(error),d=transactionErrorDetails(error)
 return ['P2002','P2034','P2028'].includes(String(e.code))||
  (e.code==='P2010'&&(d.codes.some(c=>c==='1213'||c==='1205')||d.kinds.includes('TransactionWriteConflict')))||
  (e.name==='DriverAdapterError'&&(d.codes.some(c=>c==='1213'||c==='1205')||d.kinds.includes('TransactionWriteConflict')))||
  (typeof e.errno==='number'&&[1205,1213].includes(e.errno))
}
