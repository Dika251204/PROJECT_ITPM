import jpeg from 'jpeg-js'
export const fixtureJpeg='data:image/jpeg;base64,'+Buffer.from(jpeg.encode({width:2,height:2,data:Buffer.alloc(16,255)},80).data).toString('base64')
