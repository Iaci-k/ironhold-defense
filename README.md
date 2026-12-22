# IRONHOLD: Sector 7 — 3D Frontline

เกม **RTS Base Defense แบบ 3D** มุมกล้องยุทธวิธีเฉียง สร้างด้วย Three.js และ Vanilla JavaScript ออกแบบให้เล่นด้วยการแตะบน iPad / มือถือ และ deploy เป็นเว็บบน Vercel ได้

## สิ่งที่สร้างใหม่
- **สนามรบ 3D จริง**: พื้นที่รบแบบมีมิติ แสงบรรยากาศ หมอก ฉากหิน บังเกอร์ จุดตรวจ และฐานบัญชาการ
- **หน่วยรบ 3D**: ทหารที่สั่งเคลื่อนที่ได้ รถถังศัตรู และยานพาหนะประกอบฉาก
- **ระบบป้องกันฐาน**: ป้อมปืนกล ปืนครก เทสลา และกำแพง พร้อมระบบยิงอัตโนมัติ กระสุน และความเสียหาย
- **Endless Waves**: ศัตรูบุกเป็นระลอก ความยากเพิ่มขึ้น มีรถถังหนักในบางเวฟ
- **สกิลผู้บัญชาการ**: Airstrike และ EMP
- **เอฟเฟกต์การต่อสู้**: Kenney Particle Pack (ควัน/ประกาย), PixelFX impact/explosion effects, particle fallback และ Kenney sci-fi audio
- **HUD กระจก tactical**: แสดง HP ฐาน ทรัพยากร จำนวนศัตรู ปุ่มสร้างและคำสั่งสำหรับจอสัมผัส

## การใช้โมเดลและเอฟเฟกต์ที่ติดตั้ง
- ใช้ภาพ cut-out PNG โปร่งใสจากโมเดล Mint CC0 1.0 จำนวน 8 รายการเป็นองค์ประกอบฉากรอบสนาม
- โมเดลที่เล่นได้ เช่น ป้อมปืน ทหาร รถถัง และฐานบัญชาการ สร้างเป็น low-poly 3D meshes ภายใน Three.js
- Kenney Particle Pack ใช้เป็น texture ของควันและประกายเมื่อโหลดจาก CDN ได้
- PixelFX ถูกโหลดแบบ dynamic; หาก CDN ไม่พร้อม ระบบ particle สำรองยังทำงาน
- หมายเหตุ: Mint integration ก่อนหน้านี้เป็น PNG renders ไม่ใช่ไฟล์ GLB ที่ดาวน์โหลดมาใน repository ดังนั้นภาพ Mint จึงใช้เป็น scene dressing ส่วนโมเดลที่เคลื่อนไหว/โต้ตอบได้ในเกมนี้เป็น 3D geometry ที่สร้างในเกม

## วิธีเล่น
1. กด **เริ่มปฏิบัติการ** แล้วใช้เวลาช่วงเตรียมการวางป้อม
2. เลือกป้อมปืน / ปืนครก / เทสลา / กำแพง จากแถบด้านล่าง
3. แตะพื้นที่ว่างในสนามเพื่อวางสิ่งปลูกสร้าง
4. แตะ **เริ่มเวฟถัดไป** เพื่อเร่งการบุก หรือรอให้เวฟเริ่มอัตโนมัติ
5. ใช้ Airstrike หรือ EMP เมื่อมี Energy เพียงพอ
6. ลากบนสนามเพื่อเลื่อนกล้อง และใช้ปุ่ม +/- เพื่อซูม
7. กดปุ่มเสริมหน่วยรบเพื่อเพิ่มทหาร แล้วแตะเลือกทหารและแตะพื้นเพื่อสั่งเคลื่อนที่

## เทคโนโลยี
- Three.js r180 ผ่าน ES module CDN
- Vanilla CSS / JavaScript
- Web Audio API + Kenney audio samples
- PixelFX (dynamic import) และ Kenney Particle Pack
- Vercel static deployment; ไม่มี build command ที่ต้องตั้งค่า

## ไฟล์เดิม
ระบบ Canvas 2.5D และ simulation เดิมยังคงอยู่ใน src/renderer.js, src/game.js และโมดูลที่เกี่ยวข้อง เพื่อเก็บประวัติและย้อนกลับได้ ตัว entry point ปัจจุบันคือ index.html → src/main.js.

## เครดิต
- Mint CC0 model renders: assets/credits/MINT_CC0_ASSETS.md
- Kenney Particle Pack: assets/credits/KENNEY_PARTICLE_PACK.txt
- Kenney Sci-fi Sounds: assets/credits/KENNEY_SCI_FI_SOUNDS.txt
- แหล่ง asset catalog: docs/ASSET_SOURCES.md
