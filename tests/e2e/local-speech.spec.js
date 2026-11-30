import {test,expect} from '@playwright/test';
import {resolve} from 'node:path';

test.use({launchOptions:{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+resolve('tests/fixtures/streetlight.wav')]}});
test('browser network error falls back to locally transcribing real audio',async({page})=>{
  test.setTimeout(150000);
  await page.addInitScript(()=>{
    window.SpeechRecognition=class{
      start(){this.onerror({error:'network'});this.onend()}
      abort(){}
    };
  });
  const external=[];
  page.context().on('request',request=>{
    const url=new URL(request.url());
    if(url.protocol.startsWith('http')&&url.hostname!=='localhost')external.push(url.href);
  });
  page.on('console',message=>{if(message.type()==='error')console.error(message.text())});
  await page.goto('/');
  await page.locator('.mic').click();
  await expect(page.locator('.micarea').getByText(/Listening on this device/)).toBeVisible();
  await page.waitForTimeout(4000);
  await page.getByRole('button',{name:'Stop listening'}).click();
  await expect(page.getByRole('textbox')).toHaveValue(/street\s*light/i,{timeout:120000});
  expect(external).toEqual([]);
});


