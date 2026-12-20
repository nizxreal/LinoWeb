/**
 * ============================================================================
 * DATA MASTER INVENTARIS & ANGGOTA - LeoInnovation (LINO)
 * ============================================================================
 * File ini adalah sumber data awal untuk aplikasi web statis LeoInnovation.
 * Mengapa file JS biasa (bukan fetch JSON)? Agar web dapat dibuka langsung
 * dari browser (file://) maupun di-host di GitHub Pages tanpa kendala CORS.
 *
 * CARA MENGUBAH DATA PERMANEN DI REPO GITHUB:
 * 1. Untuk menambah/mengubah komponen: edit array `initialInventory` di bawah.
 * 2. Untuk menambah/mengubah rak penyimpanan: edit array `storageRacks`.
 * 3. Untuk mengisi daftar anggota tim asli: edit array `initialMembers`.
 * 4. Tips cepat: Anda juga bisa menambah/edit komponen langsung di browser,
 *    lalu klik tombol "Export JSON" dan salin datanya ke `initialInventory`.
 * ============================================================================
 */

(function (global) {
  'use strict';

  const labInfo = {
    shortName: 'LINO',
    fullName: 'LeoInnovation Mechatronics & Electronics Lab',
    tagline: 'Sistem pencatatan stok komponen elektronika, part mekanik, dan posisi rak bengkel.',
    systemStatus: 'Sistem Aktif (Penyimpanan Lokal)',
    dataNotice: 'Daftar anggota masih menggunakan slot contoh [DATA CONTOH]. Ubah langsung pada array initialMembers di file js/data.js.'
  };

  const storageRacks = [
    {
      id: 'RAK-A',
      name: 'Rak A',
      zone: 'Zona Elektronika Pasif',
      description: 'Komponen semikonduktor diskrit, dioda, LED, resistor, dan kapasitor.',
      slots: ['Laci 01', 'Laci 02', 'Laci 03', 'Laci 04']
    },
    {
      id: 'RAK-B',
      name: 'Rak B',
      zone: 'Zona Kontrol & Sensor',
      description: 'Mikrokontroler, modul sensor lingkungan, aktuator sinyal, dan relay.',
      slots: ['Laci 01', 'Laci 02', 'Laci 03', 'Laci 04']
    },
    {
      id: 'RAK-C',
      name: 'Rak C',
      zone: 'Zona Mekanik & Fastener',
      description: 'Baut, mur, motor servo, roda penggerak, dan bracket mekanik.',
      slots: ['Laci 01', 'Laci 02', 'Laci 03']
    },
    {
      id: 'BOX-KBL',
      name: 'Box Kabel 01',
      zone: 'Zona Wiring & Konektor',
      description: 'Kabel jumper, kabel serabut AWG, heatshrink, dan pin header.',
      slots: ['Kompartemen A', 'Kompartemen B']
    }
  ];

  const initialInventory = [
    {
      id: 'EL-DIO-001',
      name: 'Dioda Penyearah 1N4007',
      category: 'Komponen Pasif',
      stock: 48,
      minStock: 15,
      unit: 'pcs',
      spec: '1A / 1000V VRRM, paket DO-41, proteksi polaritas & penyearah daya',
      location: 'Rak A - Laci 01',
      rackId: 'RAK-A',
      slot: 'Laci 01',
      notes: 'Gunakan untuk proteksi reverse-polarity rangkaian DC 12V-24V.'
    },
    {
      id: 'EL-DIO-002',
      name: 'Dioda Switching 1N4148',
      category: 'Komponen Pasif',
      stock: 10,
      minStock: 15,
      unit: 'pcs',
      spec: '200mA / 100V, fast switching 4ns, paket DO-35',
      location: 'Rak A - Laci 01',
      rackId: 'RAK-A',
      slot: 'Laci 01',
      notes: 'Dipakai untuk flyback sinyal cepat dan clamping logic level.'
    },
    {
      id: 'EL-LED-003',
      name: 'LED 5mm Diffused (Merah/Hijau/Biru)',
      category: 'Komponen Pasif',
      stock: 75,
      minStock: 20,
      unit: 'pcs',
      spec: 'Forward voltage 2.0V-3.2V, arus nominal 20mA, diameter 5mm',
      location: 'Rak A - Laci 02',
      rackId: 'RAK-A',
      slot: 'Laci 02',
      notes: 'Wajib pasang resistor seri 220 Ohm atau 330 Ohm pada pin 5V.'
    },
    {
      id: 'EL-RES-004',
      name: 'Resistor 220 Ohm 1/4W',
      category: 'Komponen Pasif',
      stock: 120,
      minStock: 30,
      unit: 'pcs',
      spec: 'Metal film 220 Ohm, daya 0.25W, toleransi 1%',
      location: 'Rak A - Laci 02',
      rackId: 'RAK-A',
      slot: 'Laci 02',
      notes: 'Standar pembatas arus LED indikator 3.3V dan 5V.'
    },
    {
      id: 'EL-RES-005',
      name: 'Resistor 1k Ohm 1/4W',
      category: 'Komponen Pasif',
      stock: 85,
      minStock: 30,
      unit: 'pcs',
      spec: 'Metal film 1k Ohm, daya 0.25W, toleransi 1%',
      location: 'Rak A - Laci 02',
      rackId: 'RAK-A',
      slot: 'Laci 02',
      notes: 'Untuk bias basis transistor NPN dan pembagi tegangan.'
    },
    {
      id: 'EL-RES-006',
      name: 'Resistor 10k Ohm 1/4W',
      category: 'Komponen Pasif',
      stock: 12,
      minStock: 25,
      unit: 'pcs',
      spec: 'Metal film 10k Ohm, daya 0.25W, toleransi 1%',
      location: 'Rak A - Laci 03',
      rackId: 'RAK-A',
      slot: 'Laci 03',
      notes: 'Pull-up / pull-down default pin I2C dan push button.'
    },
    {
      id: 'EL-CAP-007',
      name: 'Kapasitor Elektrolit 100uF 25V',
      category: 'Komponen Pasif',
      stock: 34,
      minStock: 10,
      unit: 'pcs',
      spec: '100uF, rating 25V DC, radial THT, suhu maks 105C',
      location: 'Rak A - Laci 04',
      rackId: 'RAK-A',
      slot: 'Laci 04',
      notes: 'Filter ripple catu daya motor servo dan modul WiFi.'
    },
    {
      id: 'EL-CAP-008',
      name: 'Kapasitor Keramik 100nF (104)',
      category: 'Komponen Pasif',
      stock: 90,
      minStock: 20,
      unit: 'pcs',
      spec: '100nF / 0.1uF, 50V, pitch 2.54mm/5.08mm',
      location: 'Rak A - Laci 04',
      rackId: 'RAK-A',
      slot: 'Laci 04',
      notes: 'Decoupling VCC-GND sedekat mungkin dengan IC.'
    },
    {
      id: 'WR-KBL-009',
      name: 'Kabel Jumper Male-Female 20cm',
      category: 'Kabel & Konektor',
      stock: 60,
      minStock: 20,
      unit: 'helai',
      spec: 'Ribbon 20cm, pitch 2.54mm, konektor DuPont Male ke Female',
      location: 'Box Kabel 01 - Kompartemen A',
      rackId: 'BOX-KBL',
      slot: 'Kompartemen A',
      notes: 'Kabel prototyping breadboard ke header mikrokontroler.'
    },
    {
      id: 'WR-AWG-010',
      name: 'Kabel Serabut Silikon 22 AWG',
      category: 'Kabel & Konektor',
      stock: 8,
      minStock: 10,
      unit: 'meter',
      spec: 'Tembaga tinned 22 AWG, insulasi silikon tahan panas 200C, merah & hitam',
      location: 'Box Kabel 01 - Kompartemen B',
      rackId: 'BOX-KBL',
      slot: 'Kompartemen B',
      notes: 'Stok warna hitam mulai menipis, pisahkan untuk jalur daya.'
    },
    {
      id: 'MD-MCU-011',
      name: 'ESP32 DevKit V1 (30 Pin)',
      category: 'Modul & Sensor',
      stock: 6,
      minStock: 3,
      unit: 'unit',
      spec: 'Dual-core Xtensa LX6 240MHz, WiFi + BLE 4.2, USB-to-UART CP2102',
      location: 'Rak B - Laci 01',
      rackId: 'RAK-B',
      slot: 'Laci 01',
      notes: 'Pin GPIO 34-39 hanya mendukung input analog/digital.'
    },
    {
      id: 'MD-SNS-012',
      name: 'Sensor Jarak Ultrasonic HC-SR04',
      category: 'Modul & Sensor',
      stock: 9,
      minStock: 4,
      unit: 'unit',
      spec: 'Tegangan 5V DC, jarak ukur 2cm-400cm, sudut efektif 15 derajat',
      location: 'Rak B - Laci 02',
      rackId: 'RAK-B',
      slot: 'Laci 02',
      notes: 'Gunakan level shifter atau pembagi tegangan pada pin Echo jika ke ESP32.'
    },
    {
      id: 'MD-ACT-013',
      name: 'Modul Relay 2 Channel 5V Optocoupler',
      category: 'Modul & Sensor',
      stock: 2,
      minStock: 3,
      unit: 'unit',
      spec: 'Coil 5V DC, beban kontak maks 10A 250VAC / 30VDC, trigger Low/High jumper',
      location: 'Rak B - Laci 03',
      rackId: 'RAK-B',
      slot: 'Laci 03',
      notes: 'Periksa posisi jumper JD-VCC sebelum menyambung beban AC.'
    },
    {
      id: 'MD-SNS-014',
      name: 'Sensor Suhu & Kelembaban DHT22',
      category: 'Modul & Sensor',
      stock: 0,
      minStock: 3,
      unit: 'unit',
      spec: '3.3V-5.5V DC, rentang -40C s.d 80C (+/-0.5C), protokol single-bus',
      location: 'Rak B - Laci 04',
      rackId: 'RAK-B',
      slot: 'Laci 04',
      notes: 'Habis terpakai di proyek monitoring ruang inkubator, perlu pengadaan.'
    },
    {
      id: 'MK-FST-015',
      name: 'Baut M3 x 12mm Socket Hex',
      category: 'Mekanik & Aktuator',
      stock: 140,
      minStock: 40,
      unit: 'pcs',
      spec: 'Stainless steel SS304, ulir M3 pitch 0.5mm, panjang 12mm',
      location: 'Rak C - Laci 01',
      rackId: 'RAK-C',
      slot: 'Laci 01',
      notes: 'Untuk mounting bracket aluminium dan akrilik 3-5mm.'
    },
    {
      id: 'MK-FST-016',
      name: 'Mur Hex M3 Stainless',
      category: 'Mekanik & Aktuator',
      stock: 155,
      minStock: 40,
      unit: 'pcs',
      spec: 'Stainless steel SS304, diameter ulir M3, kunci pas 5.5mm',
      location: 'Rak C - Laci 01',
      rackId: 'RAK-C',
      slot: 'Laci 01',
      notes: 'Pasangan standar baut M3.'
    },
    {
      id: 'MK-ACT-017',
      name: 'Motor Servo MG996R Metal Gear',
      category: 'Mekanik & Aktuator',
      stock: 4,
      minStock: 4,
      unit: 'unit',
      spec: '4.8V-7.2V DC, torsi stall 9.4-11 kg.cm, sudut gerak 180 derajat',
      location: 'Rak C - Laci 02',
      rackId: 'RAK-C',
      slot: 'Laci 02',
      notes: 'Jangan ambil arus langsung dari pin 5V board mikrokontroler.'
    },
    {
      id: 'MK-WHL-018',
      name: 'Roda Robot Smart Car 65mm + Ban Karet',
      category: 'Mekanik & Aktuator',
      stock: 8,
      minStock: 4,
      unit: 'pcs',
      spec: 'Diameter luar 65mm, lebar 26mm, lubang as D-shaft motor TT yellow',
      location: 'Rak C - Laci 03',
      rackId: 'RAK-C',
      slot: 'Laci 03',
      notes: 'Cocok untuk chasis robot line follower & rover dasar.'
    }
  ];

  const divisions = [
    { id: 'Elektro', label: 'Elektro', colorToken: 'cyan' },
    { id: 'Mekanik', label: 'Mekanik', colorToken: 'amber' },
    { id: 'Pemrograman/IoT', label: 'Pemrograman/IoT', colorToken: 'violet' },
    { id: 'Desain/3D', label: 'Desain/3D', colorToken: 'sky' },
    { id: 'Logistik/Manajemen', label: 'Logistik/Manajemen', colorToken: 'emerald' }
  ];

  /**
   * DATA ANGGOTA TIM LeoInnovation (LINO)
   * Ganti entri di bawah dengan nama, peran, dan keahlian anggota tim Anda.
   */
  const initialMembers = [
    {
      id: 'MEM-01',
      name: 'Anggota Elektro 01 [DATA CONTOH]',
      initials: 'E1',
      division: 'Elektro',
      role: 'Koordinator Perancangan PCB & Daya',
      skills: ['Skematik KiCad', 'Soldering SMD', 'Power Supply'],
      status: 'Aktif'
    },
    {
      id: 'MEM-02',
      name: 'Anggota Mekanik 01 [DATA CONTOH]',
      initials: 'M1',
      division: 'Mekanik',
      role: 'Lead Konstruksi & Aktuator',
      skills: ['Kinematika', 'Assembly Chasis', 'Transmisi Gear'],
      status: 'Aktif'
    },
    {
      id: 'MEM-03',
      name: 'Anggota IoT 01 [DATA CONTOH]',
      initials: 'I1',
      division: 'Pemrograman/IoT',
      role: 'Firmware & Integrasi Sensor',
      skills: ['ESP32 / C++', 'MQTT', 'Kalibrasi Sensor'],
      status: 'Aktif'
    },
    {
      id: 'MEM-04',
      name: 'Anggota Desain 01 [DATA CONTOH]',
      initials: 'D1',
      division: 'Desain/3D',
      role: 'Desainer Enclosure & 3D Printing',
      skills: ['CAD Fusion', 'Slicing PLA/PETG', 'Toleransi Part'],
      status: 'Aktif'
    },
    {
      id: 'MEM-05',
      name: 'Anggota Logistik 01 [DATA CONTOH]',
      initials: 'L1',
      division: 'Logistik/Manajemen',
      role: 'Admin Inventaris & Pengadaan Lab',
      skills: ['Audit Stok', 'Pelabelan Rak', 'RAB Komponen'],
      status: 'Aktif'
    },
    {
      id: 'MEM-06',
      name: 'Anggota Elektro 02 [DATA CONTOH]',
      initials: 'E2',
      division: 'Elektro',
      role: 'Pengujian Rangkaian & Instrumentasi',
      skills: ['Osiloskop', 'Multimeter', 'Debugging Sinyal'],
      status: 'Cuti Riset'
    }
  ];

  global.LINO_DATA = {
    labInfo: labInfo,
    storageRacks: storageRacks,
    initialInventory: initialInventory,
    divisions: divisions,
    initialMembers: initialMembers
  };
})(typeof window !== 'undefined' ? window : globalThis);
