import { _electron } from 'playwright'
import {mkdtemp,rm,copyFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
const dir=await mkdtemp(tmpdir()+'/reader-')
const app=await _electron.launch({args:['.','--user-data-dir='+dir]})
const path='books/Demo-test-docpath.pdf'
try{
const w=await app.firstWindow()
w.setDefaultTimeout(12000)
w.on('pageerror',console.error)
await w.locator('.banner').waitFor()
await copyFile('/tmp/book-test.pdf',path)
await w.getByText('Demo-test-docpath',{exact:true}).click()
await w.locator('.topic-link').last().click()
console.log(await w.locator('.source').innerText())
await w.getByText('Kompresuj informacje',{exact:true}).click()
await w.locator('.gate').waitFor()
console.log('gate ok')
}catch(e){console.log(await (await app.firstWindow()).locator('body').innerText().then(x=>x.slice(0,600)));throw e}
finally{await app.close();await rm(path,{force:true});await rm(dir,{recursive:true,force:true})}
