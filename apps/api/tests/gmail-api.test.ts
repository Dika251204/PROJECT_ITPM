import {test} from 'node:test'
import assert from 'node:assert/strict'
import {
  mailConfig,
  sendGmailMail
} from '../src/modules/auth/mail'

const env={
  NODE_ENV:'production',
  APP_ORIGIN:'https://mercis.example',
  MAIL_PROVIDER:'gmail-api',
  GMAIL_CLIENT_ID:'fixture-client',
  GMAIL_CLIENT_SECRET:'fixture-secret',
  GMAIL_REFRESH_TOKEN:'fixture-refresh',
  GMAIL_FROM:'sender@example.invalid'
}

const message={
  to:'buyer@example.invalid',
  subject:'Mercis Test',
  text:'Gmail API integration test'
}

test('Gmail API requires HTTPS and OAuth configuration',()=>{
  assert.equal(mailConfig(env).mode,'gmail-api')

  assert.throws(()=>mailConfig({
    ...env,
    GMAIL_REFRESH_TOKEN:''
  }))

  assert.throws(()=>mailConfig({
    ...env,
    APP_ORIGIN:'http://mercis.example'
  }))

  assert.throws(()=>mailConfig({
    ...env,
    MAIL_PROVIDER:'invalid'
  }))

  assert.equal(mailConfig({}).mode,'local')
})

test('Gmail API refreshes token and sends MIME message',async()=>{
  const config=mailConfig(env)

  if(config.mode!=='gmail-api')throw Error('Wrong provider')

  let calls=0

  const fakeFetch:typeof fetch=async(input,init)=>{
    calls++

    if(calls===1){
      assert.equal(input,'https://oauth2.googleapis.com/token')

      const body=init?.body as URLSearchParams
      assert.equal(body.get('grant_type'),'refresh_token')
      assert.equal(body.get('refresh_token'),'fixture-refresh')

      return Response.json({access_token:'fixture-access'})
    }

    assert.equal(
      input,
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'
    )

    assert.equal(
      new Headers(init?.headers).get('Authorization'),
      'Bearer fixture-access'
    )

    const body=JSON.parse(String(init?.body))

    const mime=Buffer.from(
      body.raw,'base64url'
    ).toString('utf8')

    assert.match(mime,/buyer@example.invalid/)
    assert.match(mime,/Mercis Test/)

    return Response.json({id:'fixture-message'})
  }

  await sendGmailMail(config,message,fakeFetch)
  assert.equal(calls,2)
})

test('Invalid OAuth token fails safely',async()=>{
  const config=mailConfig(env)

  if(config.mode!=='gmail-api')throw Error('Wrong provider')

  const fakeFetch:typeof fetch=async()=>{
    return Response.json(
      {error:'invalid_grant'},
      {status:400}
    )
  }

  await assert.rejects(
    sendGmailMail(config,message,fakeFetch),
    {status:503}
  )
})

test('Gmail delivery failure fails safely',async()=>{
  const config=mailConfig(env)

  if(config.mode!=='gmail-api')throw Error('Wrong provider')

  let calls=0

  const fakeFetch:typeof fetch=async()=>{
    calls++

    return calls===1
      ? Response.json({access_token:'fixture-access'})
      : Response.json({error:'fixture-error'},{status:403})
  }

  await assert.rejects(
    sendGmailMail(config,message,fakeFetch),
    {status:503}
  )
})
