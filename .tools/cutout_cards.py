# 從牌背照片切出牌（找出每張牌的四個角，拉正成長方形，圓角去背）
# 用法: python3 -I cutout_cards.py <照片> <輸出資料夾> [張數=2]
import sys,cv2,numpy as np
src,outd=sys.argv[1],sys.argv[2];N=int(sys.argv[3]) if len(sys.argv)>3 else 2
img=cv2.imread(src);H,W=img.shape[:2]
hsv=cv2.cvtColor(img,cv2.COLOR_BGR2HSV)
# 背景通常是低彩度（米色、灰、白）；牌背彩度高
sat=hsv[...,1];m=(sat>70).astype(np.uint8)*255
m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((25,25),np.uint8))
m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((15,15),np.uint8))
cs,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
cands=[]
for c in cs:
    a=cv2.contourArea(c)
    if a<W*H*0.02:continue
    (cx,cy),(w,h),ang=cv2.minAreaRect(c)
    if w*h<=0:continue
    fill=a/(w*h);ratio=min(w,h)/max(w,h)
    if fill>0.85 and 0.5<ratio<0.8:cands.append((a,cx,cy,c))
cands=sorted(sorted(cands,key=lambda x:-x[0])[:N],key=lambda x:x[1])
names='ABCDEF'
import json;res=[]
for i,(a,cx,cy,c) in enumerate(cands):
    hull=cv2.convexHull(c);peri=cv2.arcLength(hull,True);box=None
    for eps in (0.01,0.015,0.02,0.03,0.04,0.05):
        ap=cv2.approxPolyDP(hull,eps*peri,True)
        if len(ap)==4:box=ap.reshape(4,2).astype(np.float32);break
    if box is None:box=cv2.boxPoints(cv2.minAreaRect(c))
    # 角點排序：左上、右上、右下、左下
    s=box.sum(1);d=np.diff(box,axis=1).ravel()
    tl,br=box[np.argmin(s)],box[np.argmax(s)];tr,bl=box[np.argmin(d)],box[np.argmax(d)]
    w=int(round(max(np.linalg.norm(tr-tl),np.linalg.norm(br-bl))));h=int(round(max(np.linalg.norm(bl-tl),np.linalg.norm(br-tr))))
    if w>h:w,h=h,w
    inset=0.01
    pts=np.float32([tl,tr,br,bl]);dst=np.float32([[0,0],[w,0],[w,h],[0,h]])
    M=cv2.getPerspectiveTransform(pts,dst);card=cv2.warpPerspective(img,M,(w,h),flags=cv2.INTER_CUBIC)
    # 往內縮一點點，避免邊緣帶到背景
    dx,dy=int(w*inset),int(h*inset*0.7);card=card[dy:h-dy,dx:w-dx];h2,w2=card.shape[:2]
    alpha=np.zeros((h2,w2),np.uint8);r=int(w2*0.06)
    cv2.rectangle(alpha,(r,0),(w2-r,h2),255,-1);cv2.rectangle(alpha,(0,r),(w2,h2-r),255,-1)
    for (x,y) in [(r,r),(w2-r-1,r),(r,h2-r-1),(w2-r-1,h2-r-1)]:cv2.circle(alpha,(x,y),r,255,-1,lineType=cv2.LINE_AA)
    out=np.dstack([card,alpha]);p=f"{outd}/card{names[i]}.png";cv2.imwrite(p,out);res.append(p)
print(json.dumps(res))
