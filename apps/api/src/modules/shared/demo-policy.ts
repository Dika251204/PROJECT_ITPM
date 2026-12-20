export const demoMarker='local_demo_fixture_v1'
export function assertLocalDemo(host:string,database:string,env:NodeJS.ProcessEnv=process.env){
 if(env.NODE_ENV==='production'||!['localhost','127.0.0.1','::1'].includes(host)||database!=='pusat_mercis_uinma_innodb')throw Error('Demo hanya boleh dibuat di database utama pengembangan lokal InnoDB')
}
export function assertNotDemo(production:boolean,marker:unknown){
 if(production&&marker)throw Error('Database produksi tidak boleh berisi data demo lokal')
}
