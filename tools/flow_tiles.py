# The seven small bands in the journal, taken from the live drawing itself (js/flow.js). Needs playwright and pillow.
import sys,base64,io,os
from playwright.sync_api import sync_playwright
from PIL import Image
R=sys.argv[1]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); g=b.new_page(viewport={'width':200,'height':520},device_scale_factor=2)
    for look,end in (('',''),('giay','-p')):
        g.set_content('<canvas id=c style="width:200px;height:520px;display:block"></canvas>'); g.evaluate(f"document.documentElement.dataset.look='{look}'"); g.add_script_tag(content=open(R+'/js/flow.js').read().replace('const FLOW','window.FLOW')); g.evaluate("window.X=FLOW.make(document.getElementById('c'),{shot:1,load:3,at:()=>[.5,.5,.86]})")
        for n,o in [(i,'{load:%d,done:0}'%i) for i in range(4)]+[('open','{done:1}')]:
            u=g.evaluate(f"(X.shot({o},44),X.shot({o},44),document.getElementById('c').toDataURL())"); im=Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).resize((156,406),3); f=f'{R}/img/flow-{n}{end}.webp'; im.save(f,quality=62,alpha_quality=60,method=6); print(f,os.path.getsize(f)//1024,'KB')
    b.close()
