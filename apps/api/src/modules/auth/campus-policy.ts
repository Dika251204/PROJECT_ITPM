export function campusIdentityError(
  email:string,
  identityType:string,
  identityNumber:string
):string|null {
  const parts=email.trim().toLowerCase().split('@')

  if(parts.length!==2 || !parts[0] || parts[1]!=='uinmataram.ac.id') {
    return 'Pembeli wajib menggunakan email kampus @uinmataram.ac.id'
  }

  const local=parts[0]
  const number=identityNumber.trim()

  if(local.includes('+')) {
    return 'Gunakan alamat email kampus utama tanpa alias'
  }

  if(identityType==='NIM') {
    if(!/^\d+$/.test(number) || local!==number+'.mhs') {
      return 'NIM harus sesuai dengan email mahasiswa UIN Mataram'
    }
  } else if(local.endsWith('.mhs')) {
    return 'Akun mahasiswa wajib menggunakan identitas NIM'
  }

  return null
}
