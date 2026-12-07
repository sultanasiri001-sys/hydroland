import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const source=fileURLToPath(new URL('./ios-bootstrap-diagnostics.py',import.meta.url));
function python(body){
  const prelude=`import importlib.util,json,tempfile,time,sys\nfrom pathlib import Path\nfrom types import SimpleNamespace\nsys.dont_write_bytecode=True\nspec=importlib.util.spec_from_file_location('diagnostics',${JSON.stringify(source)})\nd=importlib.util.module_from_spec(spec)\nspec.loader.exec_module(d)\n`;
  const result=spawnSync('python3',['-c',prelude+body],{encoding:'utf8',timeout:8000});
  assert.equal(result.status,0,result.stderr||result.error?.message);
}
test('process whitelist excludes other apps and command arguments',()=>python(`
rows=d.process_rows('123 1 Ss 01:23 /Applications/Xcode.app/Contents/Developer/usr/bin/xcodebuild\\n124 1 S 00:01 /tmp/HYDROLANDQA\\n125 1 S 00:01 /tmp/xcodebuild --token PRIVATE_TOKEN')
assert rows==[dict(pid=123,parentPid=1,status='Ss',elapsed='01:23',name='xcodebuild')]
`));
test('log metadata excludes raw messages, credentials and application payload',()=>python(`
row=d.safe_log(dict(processImagePath='/usr/libexec/testmanagerd',timestamp='2026-12-01 00:00:00.000+0000',processID=42,eventMessage='PRIVATE_TOKEN Failed to launch Error Domain=FBSOpenApplicationServiceErrorDomain Code=3 app={PRIVATE_PAYLOAD}',formatString='PRIVATE_TOKEN',arguments=['PRIVATE_PAYLOAD'],subsystem='PRIVATE_TOKEN',category='PRIVATE_PAYLOAD'))
assert 'PRIVATE_' not in json.dumps(row)
assert row['errorDomainsAndCodes'][0]['code']==3
assert 'launch-failed' in row['signatures']
assert d.safe_log(dict(process='HYDROLANDQA',eventMessage='SECRET')) is None
`));
test('only current CLI-derived temporary directories are eligible',()=>python(`
with tempfile.TemporaryDirectory() as folder:
 root=Path(folder);valid=root/'maestro_xctestrunner_xcodebuild_output123';valid.mkdir()
 outside=root/'outside';outside.mkdir();link=root/'maestro_xctestrunner_xcodebuild_output456';link.symlink_to(outside)
 stale=root/'maestro_xctestrunner_xcodebuild_output789';stale.mkdir()
 cli='[xcodebuild, -derivedDataPath, '+str(valid)+']\\n[xcodebuild, -derivedDataPath, /tmp/maestro_xctestrunner_xcodebuild_output999]\\n[xcodebuild, -derivedDataPath, '+str(link)+']'
 assert d.derived_paths(cli,root)==[valid]
 assert stale not in d.derived_paths(cli,root)
`));
test('owned diagnostic subprocesses obey duration and output limits',()=>python(`
started=time.monotonic()
_,error=d.bounded([sys.executable,'-c','import time;time.sleep(3)'],.15)
assert error=='bounded-command-stopped'
assert time.monotonic()-started<2
d.COMMAND_LIMIT=1024
_,error=d.bounded([sys.executable,'-c','print("x"*2048)'],2)
assert error=='command-output-limit'
`));
test('completed diagnostic commands never signal a reaped process identifier',()=>python(`
calls=[]
d.os.killpg=lambda *args:calls.append(args)
value,error=d.bounded([sys.executable,'-c','print("complete")'],2)
assert error is None and value.strip()=='complete'
assert calls==[], 'A completed/reaped process group must not receive a signal'
`));
test('xcresult inventory never enters or copies attachment contents',()=>python(`
with tempfile.TemporaryDirectory() as folder:
 root=Path(folder);bundle=root/'Logs'/'Test'/'Test-driver.xcresult';bundle.mkdir(parents=True)
 (bundle/'PRIVATE_ATTACHMENT').write_text('PRIVATE_PAYLOAD')
 result=d.xcresult_metadata(root)
 assert result[0]['relativePath']=='Logs/Test/Test-driver.xcresult'
 assert 'PRIVATE_' not in json.dumps(result)
 assert set(result[0])=={'relativePath','directoryModifiedAt'}
`));
test('success creates no diagnostic artifact; failures retain whitelist metadata and unknown child exit honestly',()=>python(`
import subprocess
with tempfile.TemporaryDirectory() as folder:
 root=Path(folder);output=root/'result.json';cli=root/'maestro.txt';cli.write_text('No current derivedDataPath was emitted')
 subprocess.run([sys.executable,${JSON.stringify(source)},'--output',str(output),'--cli',str(cli),'--simulator','SYNTHETIC','--temporary-root',str(root),'--exit-status','0'],check=True)
 assert not output.exists()
 def fake(command,*_):
  if command[0]=='ps':return '7 1 S 00:01 /Applications/xcodebuild\\n8 1 S 00:01 /tmp/PRIVATE_APP',None
  return json.dumps(dict(process='testmanagerd',eventMessage='PRIVATE_TOKEN')),None
 d.bounded=fake
 d.collect(SimpleNamespace(output=str(output),cli=str(cli),simulator='SYNTHETIC',temporary_root=str(root),exit_status=37))
 content=output.read_text();report=json.loads(content)
 assert 'PRIVATE_' not in content
 assert report['originalExitStatus']==37 and report['xcodebuildExitCode'] is None
 assert len(report['processStatusAfterFailure'])==1
 assert output.stat().st_size<d.REPORT_LIMIT
`));
for(const bootstrap of [true,false])test('failure '+(bootstrap?'bootstrap':'product')+' preserves the original exit and fixture cleanup',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'hydroland-diagnostic-test-'));
  try{
    const scripts=path.join(root,'apps/mobile/scripts'),bin=path.join(root,'bin');fs.mkdirSync(scripts,{recursive:true});fs.mkdirSync(bin);
    fs.copyFileSync(fileURLToPath(new URL('./run-native-ui.sh',import.meta.url)),path.join(scripts,'run-native-ui.sh'));
    const stubs={
      node:'#!/bin/bash\nif [[ "$1" == *product-native-fixture.mjs ]];then\n trap \'touch "$TEST_ROOT/fixture-stopped";exit 0\' TERM\n touch "$TEST_ROOT/fixture-started"\n while :;do sleep .05;done\nfi\nexit 91\n',
      curl:'#!/bin/bash\ntest -f "$TEST_ROOT/fixture-started" || exit 1\nprintf \'{"synthetic":true}\\n\'\n',
      xcrun:'#!/bin/bash\nexit 0\n',
      maestro:'#!/bin/bash\n'+(bootstrap?"printf '%s\\n' 'xcuitest.installer.LocalXCTestInstaller$IOSDriverTimeoutException'\n":'')+'exit 37\n',
      python3:'#!/bin/bash\nwhile [ "$#" -gt 0 ];do\n if [ "$1" = --exit-status ];then printf \'%s\' "$2" > "$TEST_ROOT/collected-status";break;fi\n shift\ndone\nexit 19\n'
    };
    for(const [name,body]of Object.entries(stubs))fs.writeFileSync(path.join(bin,name),body,{mode:0o700});
    const result=spawnSync('bash',[path.join(scripts,'run-native-ui.sh'),'ios'],{cwd:root,encoding:'utf8',timeout:8000,
      env:{PATH:bin+path.delimiter+process.env.PATH,TEST_ROOT:root,HYDROLAND_SIMULATOR_ID:'SYNTHETIC-TEST-DEVICE'}});
    assert.equal(result.status,37,result.stderr||result.error?.message);
    if(bootstrap)assert.equal(fs.readFileSync(path.join(root,'collected-status'),'utf8'),'37');
    else assert(!fs.existsSync(path.join(root,'collected-status')));
    assert(fs.existsSync(path.join(root,'fixture-stopped')));
  }finally{fs.rmSync(root,{recursive:true,force:true})}
});
