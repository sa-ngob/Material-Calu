# Material Calculator Pro

แอปพลิเคชันสำหรับคำนวณสัดส่วนวัตถุดิบชิ้นงานพลาสติก การทำสูตรเบิกจ่าย และระบบสร้าง Report พร้อมอัปโหลดภาพ

## Deploy on Hostinger VPS

อ้างอิงสำหรับการนำโปรเจกต์นี้ขึ้น Hostinger KVM VPS (Ubuntu 24.04) ตามมาตรฐานใน Docker Compose

1) **โคลน Source Code ไปที่ Server**
   ```bash
   cd /opt
   git clone <YOUR_REPO_URL> material-calc
   cd material-calc
   ```

2) **ตั้งค่า Environment (สำคัญ)**
   ```bash
   cp deploy/.env.example deploy/.env
   nano deploy/.env
   # แก้ไข POSTGRES_PASSWORD ให้ปลอดภัย
   ```

3) **เริ่มต้นระบบครั้งแรก (First-time Deployment)**
   ```bash
   docker compose -f deploy/docker-compose.yml build
   docker compose -f deploy/docker-compose.yml up -d
   ```
   *ไฟล์ฐานข้อมูล (`schema.sql`) จะถูกรันอัตโนมัติในการรันฐานข้อมูลครั้งแรก*

4) **รอบอัปเดตระบบ (Update)**
   เมื่อมีการเขียนโค้ดเพิ่มเติม และ Pull ลง Server
   ```bash
   git pull
   docker compose -f deploy/docker-compose.yml up -d --build
   ```

5) **จัดการฐานข้อมูลฉุกเฉิน / Migration**
   หากต้องการรันคำสั่ง SQL เข้าไปที่ Container โดยตรง:
   ```bash
   docker compose -f deploy/docker-compose.yml exec db psql -U appuser_prod -d material_calc_prod -c "SELECT * FROM calculations;"
   ```
