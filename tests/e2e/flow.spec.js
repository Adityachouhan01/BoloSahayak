import {test,expect} from '@playwright/test';
test('text fallback reviews and saves a complaint',async({page})=>{
 await page.goto('/');
 await expect(page.getByText('Tell me what civic problem you are facing.')).toBeVisible();
 const input=page.getByRole('textbox',{name:'Message or speech transcript'});
 for(const text of ['road has a pothole','Pune','Kothrud']){await input.fill(text);await page.getByRole('button',{name:'Send message'}).click();await expect(input).toHaveValue('')}
 await expect(page.getByText('Complaint summary')).toBeVisible();
 await page.getByRole('button',{name:'Confirm & save'}).click();
 await expect(page.getByText('Saved in prototype',{exact:true})).toBeVisible();
 await expect(page.locator('.success strong')).toHaveText(/^BS-/);
});
for (const [name, language, utterances] of [
  ['Hindi', 'हिन्दी', ['सड़क पर गड्ढा है', 'दिल्ली', 'रोहिणी', 'पुष्टि']],
  ['English', 'English', ['Broken streetlight', 'Delhi', 'Rohini', 'confirm']],
  ['Hinglish', 'Hinglish', ['paani nahi aa raha', 'Delhi', 'Rohini', 'haan']]
]) {
  test(name + ' browser speech events reach confirmed receipt', async ({page}) => {
    await page.addInitScript(() => {
      window.SpeechRecognition = class {
        start() { window.activeRecognizer = this; this.onstart(); }
        stop() { this.onend(); }
        abort() { this.onend(); }
      };
    });
    await page.goto('/');
    await page.getByRole('button', {name:language, exact:true}).click();
    const input = page.getByRole('textbox');
    for (const utterance of utterances) {
      await page.locator('.mic').click();
      await page.evaluate(text => {
        const result = [{transcript:text}];
        result.isFinal = true;
        window.activeRecognizer.onresult({results:[result]});
        window.activeRecognizer.stop();
      }, utterance);
      await expect(input).toHaveValue(utterance);
      await page.getByRole('button',{name:'Send message'}).click();
      await expect(input).toHaveValue('');
    }
    await expect(page.locator('.success strong')).toHaveText(/^BS-/);
  });
}
test('early silent end restarts listening and manual stop prevents further restarts',async({page})=>{
  await page.addInitScript(()=>{
    window.starts=0;
    window.SpeechRecognition=class{
      start(){window.starts++;this.onstart();if(window.starts===1)setTimeout(()=>this.onend(),100)}
      stop(){this.onend()}
      abort(){this.onend()}
    };
  });
  await page.goto('/');
  await page.locator('.mic').click();
  await expect.poll(()=>page.evaluate(()=>window.starts)).toBe(2);
  await page.getByRole('button',{name:'Stop listening'}).click();
  await expect(page.getByRole('button',{name:'Tap to speak'})).toBeVisible();
  await page.waitForTimeout(900);
  expect(await page.evaluate(()=>window.starts)).toBe(2);
});
for(const width of [320,1280]){
  test('category shortcut and layout at '+width+'px',async({page})=>{
    await page.setViewportSize({width,height:800});
    await page.goto('/');
    await page.getByRole('button',{name:'Water supply',exact:true}).click();
    await expect(page.getByRole('textbox')).toBeFocused();
    await page.getByRole('button',{name:'Send message'}).click();
    await expect(page.getByText('Which city or town is this in?')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
