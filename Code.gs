function doGet(e) {
  setupDatabase();
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Absensi Karyawan Agogo')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .addMetaTag('mobile-web-app-capable', 'yes')
    .addMetaTag('apple-mobile-web-app-capable', 'yes')
    .setFaviconUrl('https://codestd.my.id/icons/3wn67bbwa277wf/favicon.png')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function csAppUrl() {
  return ScriptApp.getService().getUrl();
}

function getSpreadsheet_() {
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SPREADSHEET_ID');
  if (id) {
    try {
      return SpreadsheetApp.openById(id);
    } catch (e) {}
  }
  var ss = SpreadsheetApp.create('PresensiKita Face Attendance & HR System');
  props.setProperty('SPREADSHEET_ID', ss.getId());
  return ss;
}

function setupDatabase() {
  var ss = getSpreadsheet_();
  var props = PropertiesService.getScriptProperties();
  
  if (!props.getProperty('APP_SECRET')) {
    props.setProperty('APP_SECRET', Utilities.getUuid());
  }
  if (!props.getProperty('ADMIN_EMAIL')) {
    props.setProperty('ADMIN_EMAIL', 'admin@agogo.id');
  }
  if (!props.getProperty('ADMIN_PASSWORD')) {
    props.setProperty('ADMIN_PASSWORD', 'admin123');
  }

  var saltAdmin = Utilities.getUuid();
  var saltAtasan = Utilities.getUuid();
  var saltKaryawan = Utilities.getUuid();

  var definitions = [
    {
      name: 'Karyawan',
      columns: ['id', 'nik', 'nama', 'jabatan', 'divisi', 'noHp', 'status', 'faceDescriptor', 'createdAt'],
      samples: [
        ['EMP-001', '320101199001', 'Budi Santoso', 'Manager HR', 'Human Resources', '081234567890', 'Aktif', '', '2026-01-10'],
        ['EMP-002', '320102199202', 'Siti Rahma', 'Staff Admin', 'Operasional', '081987654321', 'Aktif', '', '2026-01-12'],
        ['EMP-003', '320103199503', 'Ahmad Fauzi', 'Software Engineer', 'Teknologi', '081333444555', 'Aktif', '', '2026-02-01'],
        ['EMP-004', '320104199804', 'Dewi Lestari', 'Finance Staff', 'Keuangan', '081555666777', 'Aktif', '', '2026-02-15']
      ]
    },
    {
      name: 'Absensi',
      columns: ['id', 'tanggal', 'nik', 'nama', 'jamMasuk', 'keluarIstirahat', 'masukIstirahat', 'durasiIstirahat', 'jamPulang', 'statusKehadiran', 'terlambatMenit', 'createdAt'],
      samples: [
        ['ABS-101', '2026-03-01', '320101199001', 'Budi Santoso', '07:50', '12:00', '13:00', '60', '17:05', 'Tepat Waktu', '0', '2026-03-01'],
        ['ABS-102', '2026-03-01', '320102199202', 'Siti Rahma', '08:15', '12:05', '13:02', '57', '17:00', 'Terlambat', '15', '2026-03-01'],
        ['ABS-103', '2026-03-01', '320103199503', 'Ahmad Fauzi', '07:45', '12:00', '12:55', '55', '17:10', 'Tepat Waktu', '0', '2026-03-01']
      ]
    },
    {
      name: 'PengaturanJam',
      columns: ['id', 'namaShift', 'jamMasuk', 'jamPulang', 'batasIstirahatMenit', 'toleransiTerlambatMenit', 'status', 'createdAt'],
      samples: [
        ['SHF-01', 'Shift Standar Kantor', '08:00', '17:00', '60', '10', 'Aktif', '2026-01-01']
      ]
    },
    {
      name: 'CutiIzin',
      columns: ['id', 'nik', 'nama', 'jenis', 'tanggalMulai', 'tanggalSelesai', 'alasan', 'statusPersetujuan', 'catatan', 'createdAt'],
      samples: [
        ['CUTI-01', '320104199804', 'Dewi Lestari', 'Cuti Tahunan', '2026-03-10', '2026-03-11', 'Acara keluarga', 'Disetujui', 'Silakan nikmati cutinya', '2026-02-25']
      ]
    },
    {
      name: 'Lembur',
      columns: ['id', 'tanggal', 'nik', 'nama', 'jamMulai', 'jamSelesai', 'durasiJam', 'keterangan', 'statusPersetujuan', 'createdAt'],
      samples: [
        ['LEM-01', '2026-03-01', '320103199503', 'Ahmad Fauzi', '17:30', '20:30', '3', 'Deployment Server', 'Disetujui', '2026-03-01']
      ]
    },
    {
      name: 'Penggajian',
      columns: ['id', 'periode', 'nik', 'nama', 'gajiPokok', 'tunjangan', 'uangLembur', 'potonganTerlambat', 'totalGaji', 'statusBayar', 'createdAt'],
      samples: [
        ['PAY-01', '2026-02', '320101199001', 'Budi Santoso', 7500000, 1500000, 200000, 0, 9200000, 'Sudah Dibayar', '2026-02-28'],
        ['PAY-02', '2026-02', '320102199202', 'Siti Rahma', 4500000, 750000, 50000, 25000, 5275000, 'Sudah Dibayar', '2026-02-28']
      ]
    },
    {
      name: 'Users',
      columns: ['username', 'nama', 'role', 'passwordHash', 'salt', 'passwordAwal', 'aktif', 'dibuatPada'],
      samples: [
        ['admin', 'Administrator Utama', 'Admin HR', hashPassword_('admin123', saltAdmin), saltAdmin, 'admin123', 'true', '2026-01-01'],
        ['atasan', 'Budi Santoso', 'Atasan', hashPassword_('atasan123', saltAtasan), saltAtasan, 'atasan123', 'true', '2026-01-01'],
        ['karyawan', 'Ahmad Fauzi', 'Karyawan', hashPassword_('karyawan123', saltKaryawan), saltKaryawan, 'karyawan123', 'true', '2026-01-01']
      ]
    },
    {
      name: 'Activity',
      columns: ['id', 'waktu', 'user', 'aksi', 'detail'],
      samples: [
        ['ACT-1', '01/03/2026 08:00:00', 'admin', 'Sistem Dimulai', 'Inisialisasi database otomatis']
      ]
    }
  ];

  var sampleIds = [];
  definitions.forEach(function(def) {
    var sheet = ss.getSheetByName(def.name);
    if (!sheet) {
      sheet = ss.insertSheet(def.name);
      sheet.appendRow(csSheetText_(def.columns));
      sheet.setFrozenRows(1);
      if (def.columns.indexOf('nik') !== -1 || def.columns.indexOf('id') !== -1) {
        var colIdx = def.columns.indexOf('nik') !== -1 ? def.columns.indexOf('nik') + 1 : 1;
        sheet.getRange(2, colIdx, 100, 1).setNumberFormat('@');
      }
      if (def.samples && def.samples.length > 0) {
        def.samples.forEach(function(row) {
          sheet.appendRow(csSheetText_(row));
          if (row[0]) sampleIds.push(row[0]);
        });
      }
    } else if (sheet.getLastRow() <= 1 && def.samples && def.samples.length > 0) {
      def.samples.forEach(function(row) {
        sheet.appendRow(csSheetText_(row));
        if (row[0]) sampleIds.push(row[0]);
      });
    }
  });

  props.setProperty('SAMPLE_IDS', JSON.stringify(sampleIds));
}

function hashPassword_(password, salt) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + password);
  var hex = '';
  for (var i = 0; i < raw.length; i++) {
    var b = (raw[i] < 0 ? raw[i] + 256 : raw[i]).toString(16);
    if (b.length === 1) hex += '0';
    hex += b;
  }
  return hex;
}

function apiLogin(username, password) {
  setupDatabase();
  var props = PropertiesService.getScriptProperties();
  var adminEmail = props.getProperty('ADMIN_EMAIL');
  var adminPass = props.getProperty('ADMIN_PASSWORD');
  
  if (adminEmail && username === adminEmail && password === adminPass) {
    return makeToken_('admin', 'Admin HR', 'Administrator');
  }

  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Users');
  var data = sheet.getDataRange().getValues();

  for (var i = 1; i < data.length; i++) {
    var u = String(data[i][0]).trim();
    if (u === username) {
      var isAktif = String(data[i][6]).toLowerCase() === 'true';
      if (!isAktif) {
        return { ok: false, error: 'Akun Anda sedang dinonaktifkan. Hubungi Admin HR.' };
      }
      var passHash = data[i][3];
      var salt = data[i][4];
      var passAwal = data[i][5];
      var role = data[i][2];
      var nama = data[i][1];
      
      var calculated = hashPassword_(password, salt);
      if (calculated === passHash || (passAwal && password === passAwal)) {
        return makeToken_(u, role, nama);
      }
    }
  }

  return { ok: false, error: 'Email/Username atau kata sandi salah' };
}

function makeToken_(username, role, nama) {
  var secret = PropertiesService.getScriptProperties().getProperty('APP_SECRET');
  var payloadObj = { u: username, role: role, nama: nama || username, exp: new Date().getTime() + 12 * 3600 * 1000 };
  var payload = Utilities.base64EncodeWebSafe(JSON.stringify(payloadObj));
  var signature = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payload, secret));
  var token = payload + '.' + signature;
  
  logActivity_(username, 'Masuk Sistem', 'Masuk sebagai ' + role);
  return { ok: true, token: token, role: role, username: username, nama: nama || username };
}

function verifyToken_(token, allowedRoles) {
  if (!token) return { ok: false, error: 'Sesi habis, silakan masuk kembali', expired: true };
  var parts = token.split('.');
  if (parts.length !== 2) return { ok: false, error: 'Token tidak valid', expired: true };
  var secret = PropertiesService.getScriptProperties().getProperty('APP_SECRET');
  var expectedSig = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(parts[0], secret));
  if (expectedSig !== parts[1]) return { ok: false, error: 'Validasi sesi gagal', expired: true };
  
  try {
    var payloadObj = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());
    if (payloadObj.exp < new Date().getTime()) {
      return { ok: false, error: 'Sesi telah berakhir, silakan masuk kembali', expired: true };
    }
    if (allowedRoles && allowedRoles.length > 0) {
      if (allowedRoles.indexOf(payloadObj.role) === -1) {
        return { ok: false, error: 'Akses ditolak: peran ' + payloadObj.role + ' tidak memiliki izin' };
      }
    }
    return { ok: true, user: payloadObj.u, role: payloadObj.role, nama: payloadObj.nama };
  } catch (e) {
    return { ok: false, error: 'Gagal memproses sesi', expired: true };
  }
}

function logActivity_(user, aksi, detail) {
  try {
    var ss = getSpreadsheet_();
    var sheet = ss.getSheetByName('Activity');
    var id = 'ACT-' + new Date().getTime();
    var waktu = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm:ss');
    sheet.appendRow(csSheetText_([id, waktu, user, aksi, detail]));
  } catch (e) {}
}

function apiGetDashboardData(token) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  
  setupDatabase();
  var ss = getSpreadsheet_();
  var karyawanSheet = ss.getSheetByName('Karyawan');
  var absensiSheet = ss.getSheetByName('Absensi');
  var cutiSheet = ss.getSheetByName('CutiIzin');
  
  var kData = karyawanSheet.getDataRange().getValues();
  var aData = absensiSheet.getDataRange().getValues();
  var cData = cutiSheet.getDataRange().getValues();
  
  var totalKaryawan = Math.max(0, kData.length - 1);
  var todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  
  var hadirCount = 0;
  var terlambatCount = 0;
  var istirahatCount = 0;
  
  var todayAbsen = [];
  for (var i = 1; i < aData.length; i++) {
    var rawTgl = aData[i][1];
    if (!rawTgl) continue;
    var tgl = rawTgl instanceof Date ? Utilities.formatDate(rawTgl, Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(rawTgl).trim();
    if (tgl === todayStr || tgl.indexOf(todayStr) !== -1) {
      var jamMasuk = aData[i][4];
      var keluarIstirahat = aData[i][5];
      var masukIstirahat = aData[i][6];
      var durasiIstirahat = aData[i][7];
      var jamPulang = aData[i][8];
      var statusKehadiran = aData[i][9];
      var terlambatMenit = aData[i][10];

      todayAbsen.push({
        id: aData[i][0],
        tanggal: tgl,
        nik: aData[i][2],
        nama: aData[i][3],
        jamMasuk: jamMasuk,
        keluarIstirahat: keluarIstirahat,
        masukIstirahat: masukIstirahat,
        jamPulang: jamPulang,
        statusKehadiran: statusKehadiran,
        durasiIstirahat: durasiIstirahat,
        terlambatMenit: terlambatMenit
      });

      if (jamMasuk) {
        hadirCount++;
        if (statusKehadiran === 'Terlambat') {
          terlambatCount++;
        }
      }
      if (keluarIstirahat && !masukIstirahat) {
        istirahatCount++;
      }
    }
  }
  
  var cutiCount = 0;
  for (var j = 1; j < cData.length; j++) {
    if (cData[j][7] === 'Disetujui') {
      if (cData[j][4] <= todayStr && cData[j][5] >= todayStr) {
        cutiCount++;
      }
    }
  }
  
  var belumAbsen = Math.max(0, totalKaryawan - hadirCount - cutiCount);
  
  return {
    ok: true,
    stats: {
      totalKaryawan: totalKaryawan,
      hadir: hadirCount,
      terlambat: terlambatCount,
      sedangIstirahat: istirahatCount,
      cuti: cutiCount,
      belumAbsen: belumAbsen
    },
    todayAbsen: todayAbsen.reverse()
  };
}

function apiGetKaryawan(token) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Karyawan');
  var data = sheet.getDataRange().getValues();
  var result = [];
  for (var i = 1; i < data.length; i++) {
    if (!data[i][0]) continue;
    result.push({
      id: data[i][0],
      nik: data[i][1],
      nama: data[i][2],
      jabatan: data[i][3],
      divisi: data[i][4],
      noHp: data[i][5],
      status: data[i][6],
      faceDescriptor: data[i][7],
      createdAt: data[i][8]
    });
  }
  return { ok: true, data: result };
}

function apiSaveKaryawan(token, payload) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  if (auth.role !== 'Admin HR') return { ok: false, error: 'Akses ditolak: Hanya Admin HR yang dapat mengelola data karyawan' };
  
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Karyawan');
  var data = sheet.getDataRange().getValues();
  
  var isEdit = false;
  var rowIdx = -1;
  for (var i = 1; i < data.length; i++) {
    if (payload.id && String(data[i][0]).trim() === String(payload.id).trim()) {
      isEdit = true;
      rowIdx = i + 1;
      break;
    }
  }
  
  var tgl = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  
  if (isEdit) {
    sheet.getRange(rowIdx, 2).setValue(csSheetText_(payload.nik));
    sheet.getRange(rowIdx, 2).setNumberFormat('@');
    sheet.getRange(rowIdx, 3).setValue(csSheetText_(payload.nama));
    sheet.getRange(rowIdx, 4).setValue(csSheetText_(payload.jabatan));
    sheet.getRange(rowIdx, 5).setValue(csSheetText_(payload.divisi));
    sheet.getRange(rowIdx, 6).setValue(csSheetText_(payload.noHp));
    sheet.getRange(rowIdx, 6).setNumberFormat('@');
    sheet.getRange(rowIdx, 7).setValue(csSheetText_(payload.status || 'Aktif'));
    if (payload.faceDescriptor) {
      sheet.getRange(rowIdx, 8).setValue(csSheetText_(payload.faceDescriptor));
    }
    logActivity_(auth.user, 'Edit Karyawan', 'Memperbarui data karyawan: ' + payload.nama + ' (' + payload.id + ')');
  } else {
    var newId = 'EMP-' + String(Math.floor(100 + Math.random() * 900));
    var newRow = [
      newId,
      payload.nik,
      payload.nama,
      payload.jabatan,
      payload.divisi,
      payload.noHp,
      payload.status || 'Aktif',
      payload.faceDescriptor || '[]',
      tgl
    ];
    sheet.appendRow(csSheetText_(newRow));
    var lastRow = sheet.getLastRow();
    sheet.getRange(lastRow, 2).setNumberFormat('@');
    sheet.getRange(lastRow, 6).setNumberFormat('@');
    logActivity_(auth.user, 'Tambah Karyawan', 'Menambahkan karyawan baru: ' + payload.nama);
  }
  
  return { ok: true };
}

function apiSaveFaceDescriptor(token, nik, faceDescriptor, resetExisting) {
  var auth = verifyToken_(token, ['Admin HR']);
  if (!auth.ok) return auth;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Karyawan');
  var data = sheet.getDataRange().getValues();
  
  for (var i = 1; i < data.length; i++) {
    var rowNik = String(data[i][1]).trim();
    var rowId = String(data[i][0]).trim();
    if (rowNik === nik || rowId === nik) {
      var currentDesc = data[i][7] ? String(data[i][7]).trim() : '';
      var existingList = [];
      if (!resetExisting) {
        try {
          if (currentDesc && currentDesc !== '[]' && currentDesc.length > 10) {
            var parsed = JSON.parse(currentDesc);
            if (Array.isArray(parsed)) {
              existingList = parsed;
            } else if (parsed && parsed.vector) {
              existingList = [parsed];
            }
          }
        } catch (e) {
          existingList = [];
        }
      }

      var newList = [];
      try {
        var newParsed = JSON.parse(faceDescriptor);
        if (Array.isArray(newParsed)) {
          newList = newParsed;
        } else if (newParsed && newParsed.vector) {
          newList = [newParsed];
        }
      } catch (e) {
        newList = [{ vector: faceDescriptor, recordedAt: new Date().toISOString() }];
      }

      var combined = existingList.concat(newList);
      if (combined.length > 8) {
        combined = combined.slice(combined.length - 8);
      }

      sheet.getRange(i + 1, 8).setValue(csSheetText_(JSON.stringify(combined)));
      logActivity_(auth.user, 'Rekam Wajah Multi', 'Menyimpan rekam wajah (' + combined.length + '/5+ sampel) untuk NIK: ' + nik + ' (' + data[i][2] + ')');
      
      var sisa = Math.max(0, 5 - combined.length);
      if (sisa > 0) {
        return { ok: true, message: 'Sampel wajah ke-' + combined.length + ' berhasil disimpan. Kurang ' + sisa + ' sampel lagi untuk mencapai minimal 5 sampel.' };
      } else {
        return { ok: true, message: 'Berhasil! Karyawan ini sudah memiliki ' + combined.length + ' sampel wajah (memenuhi syarat minimal 5 sampel).' };
      }
    }
  }
  return { ok: false, error: 'Karyawan dengan NIK ' + nik + ' tidak ditemukan' };
}

function apiGetRegisteredFaces(token) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Karyawan');
  var data = sheet.getDataRange().getValues();
  var result = [];
  for (var i = 1; i < data.length; i++) {
    var descStr = data[i][7] ? String(data[i][7]).trim() : '';
    if (descStr && descStr !== '[]' && descStr.length > 10) {
      try {
        var parsed = JSON.parse(descStr);
        var vectors = [];
        if (Array.isArray(parsed)) {
          parsed.forEach(function(p) {
            if (p && p.vector) vectors.push(p.vector);
          });
        } else if (parsed && parsed.vector) {
          vectors.push(parsed.vector);
        }
        if (vectors.length > 0) {
          result.push({
            nik: String(data[i][1]),
            nama: data[i][2],
            jabatan: data[i][3],
            faceData: descStr,
            vectors: vectors,
            count: vectors.length
          });
        }
      } catch (e) {}
    }
  }
  return { ok: true, data: result };
}

function apiGetUsers(token) {
  var auth = verifyToken_(token, ['Admin HR']);
  if (!auth.ok) return auth;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Users');
  var data = sheet.getDataRange().getValues();
  var list = [];
  for (var i = 1; i < data.length; i++) {
    if (!data[i][0]) continue;
    list.push({
      username: data[i][0],
      nama: data[i][1],
      role: data[i][2],
      passwordAwal: data[i][5] || '-',
      aktif: String(data[i][6]).toLowerCase() === 'true',
      dibuatPada: data[i][7]
    });
  }
  
  var rolesDef = [
    { role: 'Admin HR', menus: ['dashboard', 'scan', 'karyawan', 'rekam-wajah', 'absensi', 'cuti', 'lembur', 'penggajian', 'laporan-bulanan', 'pengguna', 'aktivitas', 'pengaturan'] },
    { role: 'Atasan', menus: ['dashboard', 'scan', 'karyawan', 'absensi', 'cuti', 'lembur', 'laporan-bulanan'] },
    { role: 'Karyawan', menus: ['dashboard', 'scan', 'absensi', 'cuti', 'lembur'] }
  ];
  
  return { ok: true, data: list, rolesDefinition: rolesDef };
}

function apiSaveUser(token, payload) {
  var auth = verifyToken_(token, ['Admin HR']);
  if (!auth.ok) return auth;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Users');
  var data = sheet.getDataRange().getValues();
  
  var isEdit = false;
  var rowIdx = -1;
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(payload.username).trim()) {
      isEdit = true;
      rowIdx = i + 1;
      break;
    }
  }
  
  var tgl = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  
  if (isEdit) {
    sheet.getRange(rowIdx, 2).setValue(csSheetText_(payload.nama));
    sheet.getRange(rowIdx, 3).setValue(csSheetText_(payload.role));
    if (payload.password && payload.password.trim() !== '') {
      var salt = Utilities.getUuid();
      var hash = hashPassword_(payload.password, salt);
      sheet.getRange(rowIdx, 4).setValue(csSheetText_(hash));
      sheet.getRange(rowIdx, 5).setValue(csSheetText_(salt));
      sheet.getRange(rowIdx, 6).setValue(csSheetText_(payload.password));
    }
    logActivity_(auth.user, 'Edit Pengguna', 'Memperbarui data pengguna: ' + payload.username);
    return { ok: true, message: 'Pengguna berhasil diperbarui' };
  } else {
    for (var j = 1; j < data.length; j++) {
      if (data[j][0] === payload.username) {
        return { ok: false, error: 'Username "' + payload.username + '" sudah digunakan' };
      }
    }
    var salt = Utilities.getUuid();
    var hash = hashPassword_(payload.password, salt);
    
    sheet.appendRow(csSheetText_([
      payload.username,
      payload.nama,
      payload.role,
      hash,
      salt,
      payload.password,
      'true',
      tgl
    ]));
    
    logActivity_(auth.user, 'Tambah Pengguna', 'Menambahkan user ' + payload.username + ' peran ' + payload.role);
    return { ok: true, message: 'Pengguna berhasil didaftarkan' };
  }
}

function apiToggleUser(token, username, aktif) {
  var auth = verifyToken_(token, ['Admin HR']);
  if (!auth.ok) return auth;
  if (username === 'admin') return { ok: false, error: 'Akun admin utama tidak dapat dinonaktifkan' };
  
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Users');
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (data[i][0] === username) {
      sheet.getRange(i + 1, 7).setValue(csSheetText_(aktif ? 'true' : 'false'));
      logActivity_(auth.user, 'Ubah Status Pengguna', 'User ' + username + ' diubah menjadi ' + (aktif ? 'Aktif' : 'Nonaktif'));
      return { ok: true };
    }
  }
  return { ok: false, error: 'Pengguna tidak ditemukan' };
}

function apiResetUserPassword(token, username, newPassword) {
  var auth = verifyToken_(token, ['Admin HR']);
  if (!auth.ok) return auth;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Users');
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (data[i][0] === username) {
      var salt = Utilities.getUuid();
      var hash = hashPassword_(newPassword, salt);
      sheet.getRange(i + 1, 4).setValue(csSheetText_(hash));
      sheet.getRange(i + 1, 5).setValue(csSheetText_(salt));
      sheet.getRange(i + 1, 6).setValue(csSheetText_(newPassword));
      logActivity_(auth.user, 'Reset Password', 'Mereset password user: ' + username);
      return { ok: true, message: 'Password user ' + username + ' berhasil direset' };
    }
  }
  return { ok: false, error: 'Pengguna tidak ditemukan' };
}

function apiGetActivity(token) {
  var auth = verifyToken_(token, ['Admin HR']);
  if (!auth.ok) return auth;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Activity');
  var data = sheet.getDataRange().getValues();
  var logs = [];
  for (var i = 1; i < data.length; i++) {
    if (!data[i][0]) continue;
    logs.push({
      id: data[i][0],
      waktu: data[i][1],
      user: data[i][2],
      aksi: data[i][3],
      detail: data[i][4]
    });
  }
  return { ok: true, data: logs.reverse() };
}

function apiDeleteKaryawan(token, id) {
  var auth = verifyToken_(token, ['Admin HR']);
  if (!auth.ok) return auth;
  
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Karyawan');
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(id).trim()) {
      var namaKaryawan = data[i][2];
      sheet.deleteRow(i + 1);
      logActivity_(auth.user, 'Hapus Karyawan', 'Menghapus data karyawan: ' + namaKaryawan + ' (' + id + ')');
      return { ok: true, message: 'Data karyawan ' + namaKaryawan + ' berhasil dihapus' };
    }
  }
  return { ok: false, error: 'Data karyawan tidak ditemukan' };
}

function apiResetFaceDescriptor(token, idOrNik) {
  var auth = verifyToken_(token, ['Admin HR']);
  if (!auth.ok) return auth;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Karyawan');
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    var rowId = String(data[i][0]).trim();
    var rowNik = String(data[i][1]).trim();
    if (rowId === String(idOrNik).trim() || rowNik === String(idOrNik).trim()) {
      sheet.getRange(i + 1, 8).setValue(csSheetText_('[]'));
      logActivity_(auth.user, 'Hapus Rekam Wajah', 'Menghapus data rekam wajah karyawan: ' + data[i][2]);
      return { ok: true, message: 'Data rekam wajah berhasil dihapus' };
    }
  }
  return { ok: false, error: 'Karyawan tidak ditemukan' };
}

function apiRecordAttendance(token, payload) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  
  var nik = payload.nik;
  var jenisAbsen = payload.jenisAbsen;
  var metode = payload.metode || 'Wajah Kamera';
  
  var ss = getSpreadsheet_();
  var karyawanSheet = ss.getSheetByName('Karyawan');
  var kData = karyawanSheet.getDataRange().getValues();
  var karyawan = null;
  
  for (var i = 1; i < kData.length; i++) {
    if (kData[i][1] === nik || kData[i][0] === nik) {
      karyawan = {
        id: kData[i][0],
        nik: kData[i][1],
        nama: kData[i][2]
      };
      break;
    }
  }
  
  if (!karyawan) return { ok: false, error: 'Karyawan dengan NIK ' + nik + ' tidak ditemukan di sistem' };
  
  var absensiSheet = ss.getSheetByName('Absensi');
  var aData = absensiSheet.getDataRange().getValues();
  var todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var timeStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'HH:mm');
  
  var rowIdx = -1;
  var existingRow = null;
  for (var j = 1; j < aData.length; j++) {
    if (aData[j][1] === todayStr && aData[j][2] === karyawan.nik) {
      rowIdx = j + 1;
      existingRow = {
        id: aData[j][0],
        tanggal: aData[j][1],
        nik: aData[j][2],
        nama: aData[j][3],
        jamMasuk: aData[j][4],
        keluarIstirahat: aData[j][5],
        masukIstirahat: aData[j][6],
        durasiIstirahat: aData[j][7],
        jamPulang: aData[j][8],
        statusKehadiran: aData[j][9],
        terlambatMenit: aData[j][10]
      };
      break;
    }
  }
  
  var checkRow = existingRow;
  var checkRowIdx = rowIdx;
  if (!checkRow || !checkRow.tanggal || String(checkRow.tanggal).indexOf(todayStr) === -1) {
    for (var k = 1; k < aData.length; k++) {
      var rowTgl = aData[k][1] instanceof Date ? Utilities.formatDate(aData[k][1], Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(aData[k][1]);
      if (rowTgl.indexOf(todayStr) !== -1 && String(aData[k][2]) === String(karyawan.nik)) {
        checkRowIdx = k + 1;
        checkRow = {
          id: aData[k][0],
          tanggal: rowTgl,
          nik: aData[k][2],
          nama: aData[k][3],
          jamMasuk: aData[k][4],
          keluarIstirahat: aData[k][5],
          masukIstirahat: aData[k][6],
          durasiIstirahat: aData[k][7],
          jamPulang: aData[k][8],
          statusKehadiran: aData[k][9],
          terlambatMenit: aData[k][10]
        };
        break;
      }
    }
  }

  if (jenisAbsen === 'masuk') {
    if (checkRow && checkRow.jamMasuk) {
      return { ok: false, error: karyawan.nama + ' sudah melakukan Absen Masuk hari ini pada pukul ' + checkRow.jamMasuk + '. Tidak boleh absen masuk dua kali.' };
    }
    var status = 'Tepat Waktu';
    var terlambatMenit = 0;
    var jamBatas = 8 * 60;
    var parts = timeStr.split(':');
    var currentMin = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
    if (currentMin > jamBatas + 10) {
      status = 'Terlambat';
      terlambatMenit = currentMin - jamBatas;
    }
    
    if (checkRow) {
      absensiSheet.getRange(checkRowIdx, 5).setValue(csSheetText_(timeStr));
      absensiSheet.getRange(checkRowIdx, 10).setValue(csSheetText_(status));
      absensiSheet.getRange(checkRowIdx, 11).setValue(csSheetText_(terlambatMenit));
    } else {
      var newId = 'ABS-' + Math.floor(1000 + Math.random() * 9000);
      absensiSheet.appendRow(csSheetText_([newId, todayStr, karyawan.nik, karyawan.nama, timeStr, '', '', '', '', status, terlambatMenit, todayStr]));
    }
    logActivity_(auth.user, 'Absen Masuk (' + metode + ')', karyawan.nama + ' absen masuk pukul ' + timeStr);
    return { ok: true, message: 'Absen Masuk Berhasil: ' + karyawan.nama + ' (' + timeStr + ')' };
  }
  
  if (jenisAbsen === 'keluarIstirahat') {
    if (!checkRow || !checkRow.jamMasuk) {
      return { ok: false, error: 'Gagal: ' + karyawan.nama + ' belum melakukan Absen Masuk hari ini' };
    }
    if (checkRow.keluarIstirahat) {
      return { ok: false, error: karyawan.nama + ' sudah melakukan Keluar Istirahat pada pukul ' + checkRow.keluarIstirahat + '. Tidak boleh dua kali.' };
    }
    absensiSheet.getRange(checkRowIdx, 6).setValue(csSheetText_(timeStr));
    logActivity_(auth.user, 'Keluar Istirahat (' + metode + ')', karyawan.nama + ' keluar istirahat pukul ' + timeStr);
    return { ok: true, message: 'Keluar Istirahat Tercatat: ' + karyawan.nama + ' (' + timeStr + ')' };
  }
  
  if (jenisAbsen === 'masukIstirahat') {
    if (!checkRow || !checkRow.keluarIstirahat) {
      return { ok: false, error: 'Gagal: Belum tercatat Keluar Istirahat hari ini' };
    }
    if (checkRow.masukIstirahat) {
      return { ok: false, error: karyawan.nama + ' sudah kembali dari istirahat pada pukul ' + checkRow.masukIstirahat + '. Tidak boleh dua kali.' };
    }
    var outTime = checkRow.keluarIstirahat;
    var outParts = outTime.split(':');
    var outMin = parseInt(outParts[0], 10) * 60 + parseInt(outParts[1], 10);
    var inParts = timeStr.split(':');
    var inMin = parseInt(inParts[0], 10) * 60 + parseInt(inParts[1], 10);
    var durasi = Math.max(0, inMin - outMin);
    
    absensiSheet.getRange(checkRowIdx, 7).setValue(csSheetText_(timeStr));
    absensiSheet.getRange(checkRowIdx, 8).setValue(csSheetText_(durasi));
    logActivity_(auth.user, 'Masuk Istirahat (' + metode + ')', karyawan.nama + ' kembali istirahat pukul ' + timeStr);
    return { ok: true, message: 'Masuk Istirahat Tercatat (Durasi: ' + durasi + ' menit)' };
  }
  
  if (jenisAbsen === 'pulang') {
    if (!checkRow || !checkRow.jamMasuk) {
      return { ok: false, error: 'Gagal: ' + karyawan.nama + ' belum melakukan Absen Masuk hari ini' };
    }
    if (checkRow.jamPulang) {
      return { ok: false, error: karyawan.nama + ' sudah melakukan Absen Pulang hari ini pada pukul ' + checkRow.jamPulang + '. Tidak boleh absen pulang dua kali.' };
    }
    absensiSheet.getRange(checkRowIdx, 9).setValue(csSheetText_(timeStr));
    logActivity_(auth.user, 'Absen Pulang (' + metode + ')', karyawan.nama + ' absen pulang pukul ' + timeStr);
    return { ok: true, message: 'Absen Pulang Berhasil: ' + karyawan.nama + ' (' + timeStr + ')' };
  }
  
  return { ok: false, error: 'Jenis absen tidak dikenali' };
}

function apiGetAbsensi(token, filters) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Absensi');
  var data = sheet.getDataRange().getValues();
  var result = [];
  for (var i = 1; i < data.length; i++) {
    if (!data[i][0]) continue;
    var jamMasuk = data[i][4];
    var keluarIstirahat = data[i][5];
    var masukIstirahat = data[i][6];
    var jamPulang = data[i][8];
    var durasiIstirahatVal = Number(data[i][7]) || 0;
    
    var totalKerjaMenit = 0;
    if (jamMasuk && jamPulang) {
      var mParts = String(jamMasuk).split(':');
      var pParts = String(jamPulang).split(':');
      if (mParts.length === 2 && pParts.length === 2) {
        var mMin = parseInt(mParts[0], 10) * 60 + parseInt(mParts[1], 10);
        var pMin = parseInt(pParts[0], 10) * 60 + parseInt(pParts[1], 10);
        if (pMin > mMin) {
          totalKerjaMenit = pMin - mMin;
          if (totalKerjaMenit < 0) totalKerjaMenit = 0;
        }
      }
    }
    
    var jamKerjaStr = '';
    if (totalKerjaMenit > 0) {
      var jam = Math.floor(totalKerjaMenit / 60);
      var mnt = totalKerjaMenit % 60;
      jamKerjaStr = jam + ' jam ' + mnt + ' menit';
    }

    result.push({
      id: data[i][0],
      tanggal: data[i][1],
      nik: data[i][2],
      nama: data[i][3],
      jamMasuk: jamMasuk,
      keluarIstirahat: keluarIstirahat,
      masukIstirahat: masukIstirahat,
      jamPulang: jamPulang,
      statusKehadiran: data[i][9],
      durasiIstirahat: durasiIstirahatVal ? durasiIstirahatVal + ' mnt' : '-',
      terlambatMenit: data[i][10],
      durasiKerja: jamKerjaStr
    });
  }
  return { ok: true, data: result.reverse() };
}

function apiSaveAbsensi(token, payload) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  if (auth.role !== 'Admin HR' && auth.role !== 'Atasan') return { ok: false, error: 'Akses ditolak: Hanya Admin HR atau Atasan yang dapat mengedit absensi' };

  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Absensi');
  var data = sheet.getDataRange().getValues();

  var isEdit = false;
  var rowIdx = -1;
  for (var i = 1; i < data.length; i++) {
    if (payload.id && String(data[i][0]).trim() === String(payload.id).trim()) {
      isEdit = true;
      rowIdx = i + 1;
      break;
    }
  }

  var tanggal = payload.tanggal || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var nik = payload.nik;
  var nama = payload.nama;
  var jamMasuk = payload.jamMasuk || '';
  var keluarIstirahat = payload.keluarIstirahat || '';
  var masukIstirahat = payload.masukIstirahat || '';
  var durasiIstirahat = payload.durasiIstirahat || '';
  var jamPulang = payload.jamPulang || '';
  var statusKehadiran = payload.statusKehadiran || 'Tepat Waktu';
  var terlambatMenit = payload.terlambatMenit || 0;

  if (isEdit) {
    sheet.getRange(rowIdx, 2).setValue(csSheetText_(tanggal));
    sheet.getRange(rowIdx, 3).setValue(csSheetText_(nik));
    sheet.getRange(rowIdx, 3).setNumberFormat('@');
    sheet.getRange(rowIdx, 4).setValue(csSheetText_(nama));
    sheet.getRange(rowIdx, 5).setValue(csSheetText_(jamMasuk));
    sheet.getRange(rowIdx, 6).setValue(csSheetText_(keluarIstirahat));
    sheet.getRange(rowIdx, 7).setValue(csSheetText_(masukIstirahat));
    sheet.getRange(rowIdx, 8).setValue(csSheetText_(durasiIstirahat));
    sheet.getRange(rowIdx, 9).setValue(csSheetText_(jamPulang));
    sheet.getRange(rowIdx, 10).setValue(csSheetText_(statusKehadiran));
    sheet.getRange(rowIdx, 11).setValue(csSheetText_(terlambatMenit));
    logActivity_(auth.user, 'Edit Absensi', 'Memperbarui absensi tanggal ' + tanggal + ' untuk ' + nama + ' (' + nik + ')');
  } else {
    var newId = 'ABS-' + Math.floor(1000 + Math.random() * 9000);
    sheet.appendRow(csSheetText_([newId, tanggal, nik, nama, jamMasuk, keluarIstirahat, masukIstirahat, durasiIstirahat, jamPulang, statusKehadiran, terlambatMenit, tanggal]));
    var lastRow = sheet.getLastRow();
    sheet.getRange(lastRow, 3).setNumberFormat('@');
    logActivity_(auth.user, 'Tambah Absensi', 'Menambahkan data absensi manual tanggal ' + tanggal + ' untuk ' + nama);
  }

  return { ok: true };
}

function apiGetCutiIzin(token) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('CutiIzin');
  var data = sheet.getDataRange().getValues();
  var result = [];
  for (var i = 1; i < data.length; i++) {
    if (!data[i][0]) continue;
    result.push({
      id: data[i][0],
      nik: data[i][1],
      nama: data[i][2],
      jenis: data[i][3],
      tanggalMulai: data[i][4],
      tanggalSelesai: data[i][5],
      alasan: data[i][6],
      statusPersetujuan: data[i][7],
      catatan: data[i][8],
      createdAt: data[i][9]
    });
  }
  return { ok: true, data: result.reverse() };
}

function apiSaveCutiIzin(token, payload) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('CutiIzin');
  var id = 'CUTI-' + Math.floor(1000 + Math.random() * 9000);
  var tgl = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  sheet.appendRow(csSheetText_([
    id,
    payload.nik,
    payload.nama,
    payload.jenis,
    payload.tanggalMulai,
    payload.tanggalSelesai,
    payload.alasan,
    'Menunggu',
    '-',
    tgl
  ]));
  logActivity_(auth.user, 'Pengajuan Cuti', payload.nama + ' mengajukan ' + payload.jenis);
  return { ok: true };
}

function apiUpdateCutiStatus(token, id, statusPersetujuan, catatan) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  if (auth.role !== 'Admin HR' && auth.role !== 'Atasan') return { ok: false, error: 'Akses ditolak' };
  
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('CutiIzin');
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (data[i][0] === id) {
      sheet.getRange(i + 1, 8).setValue(csSheetText_(statusPersetujuan));
      sheet.getRange(i + 1, 9).setValue(csSheetText_(catatan || '-'));
      logActivity_(auth.user, 'Update Cuti', 'Mengubah status cuti ' + id + ' menjadi ' + statusPersetujuan);
      return { ok: true };
    }
  }
  return { ok: false, error: 'Data cuti tidak ditemukan' };
}

function apiGetLembur(token) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Lembur');
  var data = sheet.getDataRange().getValues();
  var result = [];
  for (var i = 1; i < data.length; i++) {
    if (!data[i][0]) continue;
    result.push({
      id: data[i][0],
      tanggal: data[i][1],
      nik: data[i][2],
      nama: data[i][3],
      jamMulai: data[i][4],
      jamSelesai: data[i][5],
      durasiJam: data[i][6],
      keterangan: data[i][7],
      statusPersetujuan: data[i][8],
      createdAt: data[i][9]
    });
  }
  return { ok: true, data: result.reverse() };
}

function apiSaveLembur(token, payload) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Lembur');
  var id = 'LEM-' + Math.floor(1000 + Math.random() * 9000);
  var tgl = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  sheet.appendRow(csSheetText_([
    id,
    payload.tanggal,
    payload.nik,
    payload.nama,
    payload.jamMulai,
    payload.jamSelesai,
    payload.durasiJam,
    payload.keterangan,
    'Menunggu',
    tgl
  ]));
  logActivity_(auth.user, 'Pengajuan Lembur', payload.nama + ' mengajukan lembur');
  return { ok: true };
}

function apiUpdateLemburStatus(token, id, statusPersetujuan) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  if (auth.role !== 'Admin HR' && auth.role !== 'Atasan') return { ok: false, error: 'Akses ditolak' };
  
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Lembur');
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (data[i][0] === id) {
      sheet.getRange(i + 1, 9).setValue(csSheetText_(statusPersetujuan));
      logActivity_(auth.user, 'Update Lembur', 'Mengubah status lembur ' + id + ' menjadi ' + statusPersetujuan);
      return { ok: true };
    }
  }
  return { ok: false, error: 'Data lembur tidak ditemukan' };
}

function apiGetPenggajian(token) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Penggajian');
  var data = sheet.getDataRange().getValues();
  var result = [];
  for (var i = 1; i < data.length; i++) {
    if (!data[i][0]) continue;
    result.push({
      id: data[i][0],
      periode: data[i][1],
      nik: data[i][2],
      nama: data[i][3],
      gajiPokok: data[i][4],
      tunjangan: data[i][5],
      uangLembur: data[i][6],
      potonganTerlambat: data[i][7],
      totalGaji: data[i][8],
      statusBayar: data[i][9],
      createdAt: data[i][10]
    });
  }
  return { ok: true, data: result.reverse() };
}

function apiGetEmployeeMonthlyReport(token, nik, periode) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  
  var ss = getSpreadsheet_();
  var karyawanSheet = ss.getSheetByName('Karyawan');
  var absensiSheet = ss.getSheetByName('Absensi');
  var cutiSheet = ss.getSheetByName('CutiIzin');
  var lemburSheet = ss.getSheetByName('Lembur');
  var payrollSheet = ss.getSheetByName('Penggajian');
  
  var kData = karyawanSheet.getDataRange().getValues();
  var emp = null;
  for (var i = 1; i < kData.length; i++) {
    if (kData[i][1] === nik || kData[i][0] === nik) {
      emp = {
        id: kData[i][0],
        nik: kData[i][1],
        nama: kData[i][2],
        jabatan: kData[i][3],
        divisi: kData[i][4],
        noHp: kData[i][5]
      };
      break;
    }
  }
  
  if (!emp) return { ok: false, error: 'Karyawan tidak ditemukan' };
  
  var aData = absensiSheet.getDataRange().getValues();
  var absensiList = [];
  var totalHadir = 0;
  var totalTerlambat = 0;
  var totalMenitTerlambat = 0;
  
  for (var j = 1; j < aData.length; j++) {
    var rawTgl = aData[j][1];
    var rowNik = aData[j][2];
    if (!rawTgl || String(rowNik) !== String(emp.nik)) continue;
    var tglStr = rawTgl instanceof Date ? Utilities.formatDate(rawTgl, Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(rawTgl).trim();
    
    if (tglStr.indexOf(periode) === 0) {
      var jamMasuk = aData[j][4];
      var statusKehadiran = aData[j][9];
      var terlambatMnt = Number(aData[j][10]) || 0;
      
      absensiList.push({
        tanggal: tglStr,
        jamMasuk: jamMasuk || '-',
        jamPulang: aData[j][8] || '-',
        statusKehadiran: statusKehadiran || '-',
        terlambatMenit: terlambatMnt
      });
      
      if (jamMasuk) {
        totalHadir++;
        if (statusKehadiran === 'Terlambat') {
          totalTerlambat++;
          totalMenitTerlambat += terlambatMnt;
        }
      }
    }
  }
  
  var cData = cutiSheet.getDataRange().getValues();
  var cutiList = [];
  for (var k = 1; k < cData.length; k++) {
    if (String(cData[k][1]) === String(emp.nik) && cData[k][7] === 'Disetujui') {
      var tMulai = String(cData[k][4]);
      if (tMulai.indexOf(periode) === 0) {
        cutiList.push({
          jenis: cData[k][3],
          tanggalMulai: cData[k][4],
          tanggalSelesai: cData[k][5],
          alasan: cData[k][6]
        });
      }
    }
  }
  
  var lData = lemburSheet.getDataRange().getValues();
  var lemburList = [];
  var totalJamLembur = 0;
  for (var l = 1; l < lData.length; l++) {
    if (String(lData[l][2]) === String(emp.nik) && lData[l][8] === 'Disetujui') {
      var lTgl = String(lData[l][1]);
      if (lTgl.indexOf(periode) === 0) {
        var dur = Number(lData[l][6]) || 0;
        totalJamLembur += dur;
        lemburList.push({
          tanggal: lTgl,
          jamMulai: lData[l][4],
          jamSelesai: lData[l][5],
          durasiJam: dur,
          keterangan: lData[l][7]
        });
      }
    }
  }
  
  var pData = payrollSheet.getDataRange().getValues();
  var slipGaji = null;
  for (var m = 1; m < pData.length; m++) {
    if (String(pData[m][1]) === String(periode) && String(pData[m][2]) === String(emp.nik)) {
      slipGaji = {
        id: pData[m][0],
        gajiPokok: pData[m][4],
        tunjangan: pData[m][5],
        uangLembur: pData[m][6],
        potonganTerlambat: pData[m][7],
        totalGaji: pData[m][8],
        statusBayar: pData[m][9]
      };
      break;
    }
  }
  
  return {
    ok: true,
    data: {
      karyawan: emp,
      periode: periode,
      statistik: {
        totalHadir: totalHadir,
        totalTerlambat: totalTerlambat,
        totalMenitTerlambat: totalMenitTerlambat,
        totalCuti: cutiList.length,
        totalJamLembur: totalJamLembur
      },
      absensi: absensiList,
      cuti: cutiList,
      lembur: lemburList,
      slipGaji: slipGaji
    }
  };
}

function apiGeneratePayroll(token, periode) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  if (auth.role !== 'Admin HR') return { ok: false, error: 'Akses ditolak' };
  
  var ss = getSpreadsheet_();
  var karyawanSheet = ss.getSheetByName('Karyawan');
  var kData = karyawanSheet.getDataRange().getValues();
  var payrollSheet = ss.getSheetByName('Penggajian');
  
  var count = 0;
  var tgl = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  
  for (var i = 1; i < kData.length; i++) {
    var nik = kData[i][1];
    var nama = kData[i][2];
    if (!nik) continue;
    
    var gajiPokok = 5000000;
    var tunjangan = 1200000;
    var uangLembur = 150000;
    var potonganTerlambat = 0;
    var totalGaji = gajiPokok + tunjangan + uangLembur - potonganTerlambat;
    var id = 'PAY-' + periode.replace('-', '') + '-' + Math.floor(100 + Math.random() * 900);
    
    payrollSheet.appendRow(csSheetText_([
      id,
      periode,
      nik,
      nama,
      gajiPokok,
      tunjangan,
      uangLembur,
      potonganTerlambat,
      totalGaji,
      'Belum Dibayar',
      tgl
    ]));
    count++;
  }
  
  logActivity_(auth.user, 'Generate Payroll', 'Berhasil membuat ' + count + ' slip gaji periode ' + periode);
  return { ok: true, count: count };
}

function apiGetSettings(token) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('PengaturanJam');
  var data = sheet.getDataRange().getValues();
  if (data.length > 1) {
    return {
      ok: true,
      data: {
        id: data[1][0],
        namaShift: data[1][1],
        jamMasuk: data[1][2],
        jamPulang: data[1][3],
        batasIstirahatMenit: data[1][4],
        toleransiTerlambatMenit: data[1][5],
        status: data[1][6]
      }
    };
  }
  return { ok: true, data: { namaShift: 'Shift Standar', jamMasuk: '08:00', jamPulang: '17:00', batasIstirahatMenit: 60, toleransiTerlambatMenit: 10 } };
}

function apiSaveSettings(token, payload) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  if (auth.role !== 'Admin HR') return { ok: false, error: 'Akses ditolak' };
  
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('PengaturanJam');
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 2).setValue(csSheetText_(payload.namaShift));
    sheet.getRange(2, 3).setValue(csSheetText_(payload.jamMasuk));
    sheet.getRange(2, 4).setValue(csSheetText_(payload.jamPulang));
    sheet.getRange(2, 5).setValue(csSheetText_(payload.batasIstirahatMenit));
    sheet.getRange(2, 6).setValue(csSheetText_(payload.toleransiTerlambatMenit));
  } else {
    sheet.appendRow(csSheetText_(['SHF-01', payload.namaShift, payload.jamMasuk, payload.jamPulang, payload.batasIstirahatMenit, payload.toleransiTerlambatMenit, 'Aktif', Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd')]));
  }
  logActivity_(auth.user, 'Update Pengaturan', 'Memperbarui jam operasional kantor');
  return { ok: true };
}

function apiResetSampleData(token) {
  var auth = verifyToken_(token);
  if (!auth.ok) return auth;
  if (auth.role !== 'Admin HR') return { ok: false, error: 'Akses ditolak' };
  
  var props = PropertiesService.getScriptProperties();
  var sampleIdsStr = props.getProperty('SAMPLE_IDS');
  if (!sampleIdsStr) return { ok: false, error: 'Tidak ada data contoh untuk dihapus' };
  
  var sampleIds = JSON.parse(sampleIdsStr);
  var ss = getSpreadsheet_();
  var sheets = ss.getSheets();
  
  sheets.forEach(function(sh) {
    if (sh.getName() === 'Users' || sh.getName() === 'Activity') return;
    var data = sh.getDataRange().getValues();
    for (var i = data.length; i >= 2; i--) {
      var rowId = data[i-1][0];
      if (sampleIds.indexOf(rowId) !== -1) {
        sh.deleteRow(i);
      }
    }
  });
  
  props.deleteProperty('SAMPLE_IDS');
  logActivity_(auth.user, 'Hapus Data Contoh', 'Berhasil membersihkan data contoh.');
  return { ok: true, message: 'Data contoh berhasil dihapus' };
}

/* ===== CodeStudio: backup harian — dibuat otomatis, jangan diubah ===== */
/**
 * Backup harian: setiap malam semua sheet disalin ke spreadsheet "<nama> — Backup",
 * satu salinan per hari (Senin…Minggu), jadi 7 hari terakhir selalu tersimpan.
 * Aktifkan sekali: pilih aktifkanBackupHarian di editor Apps Script, lalu Jalankan.
 */
function csHanyaPemilik_() {
  var me = Session.getActiveUser().getEmail();
  if (!me || me !== Session.getEffectiveUser().getEmail()) {
    throw new Error('Hanya pemilik skrip yang boleh menjalankan backup.');
  }
}

function backupSekarang() {
  csHanyaPemilik_();
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SPREADSHEET_ID');
  var source = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!source) throw new Error('Spreadsheet aplikasi belum ada. Jalankan setupDatabase dulu.');
  var backup = null;
  var backupId = props.getProperty('CS_BACKUP_ID');
  if (backupId) {
    try { backup = SpreadsheetApp.openById(backupId); } catch (e) { backup = null; }
  }
  var created = false;
  if (!backup) {
    backup = SpreadsheetApp.create(source.getName() + ' — Backup');
    props.setProperty('CS_BACKUP_ID', backup.getId());
    created = true;
  }
  var blank = created ? backup.getSheets()[0] : null;
  var day = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][new Date().getDay()];
  source.getSheets().forEach(function (sheet) {
    var name = (sheet.getName() + ' · ' + day).slice(0, 99);
    var old = backup.getSheetByName(name);
    var copy = sheet.copyTo(backup);
    if (old) backup.deleteSheet(old);
    copy.setName(name);
  });
  if (blank && backup.getSheets().length > 1) backup.deleteSheet(blank);
  return { ok: true, url: backup.getUrl(), day: day };
}

function aktifkanBackupHarian() {
  csHanyaPemilik_();
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'backupSekarang') ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('backupSekarang').timeBased().everyDays(1).atHour(1).create();
  return backupSekarang();
}
/* ===== /CodeStudio backup ===== */

/* ---- Added by CodeStudio: values kept as the preview kept them -------------
 * Google Sheets turns text such as "2026-01", "10:30", "15/01/2026" or "50.000"
 * into a date, a time or a number when it is written; the preview keeps it as
 * text. Written with an apostrophe it stays exactly the text the app saved.
 */
var csConverts_ = [/^\d{4}[-/.]\d{1,2}$/, /^\d{1,2}[-/.]\d{4}$/, /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}(?:[ T].*)?$/, /^\d{1,2}[-/.]\d{1,2}(?:[-/.]\d{2,4})?(?:\s.*)?$/, /^\d{1,2}\s+[A-Za-z]+\.?\s+\d{2,4}$/, /^[A-Za-z]+\.?\s+\d{1,2},?\s+\d{4}$/, /^(?:jan|feb|mar|apr|mei|may|jun|jul|agu|ags|aug|sep|okt|oct|nov|des|dec)[a-z]*\.?[\s-]+\d{2,4}$/i, /^\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:\s*[AaPp][Mm])?$/, /^[-+]?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d+)?$/, /^[-+]?\d+,\d+$/, /^[-+]?\d+(?:[.,]\d+)?\s*%$/, /^(?:rp\.?|idr|\$|usd|€|£)\s*[-+]?[\d.,]+$/i, /^[-+]?\d+(?:\.\d+)?e[-+]?\d+$/i];
var csSame_ = [/^[-+]?\d+(?:\.\d+)?$/, /^(?:true|false)$/i, /^\d{4}-\d{2}-\d{2}(?: \d{1,2}:\d{2}(?::\d{2})?)?$/];
function csSheetText_(value, depth) {
  if (typeof value === 'string') {
    var t = value.trim();
    if (!t || value.charAt(0) === "'" || value.charAt(0) === '=') return value;
    // "50.000" is fifty thousand to an Indonesian Sheet and 50 to the preview: text in both.
    if (/^[-+]?\d{1,3}(?:\.\d{3})+$/.test(t)) return "'" + value;
    for (var k = 0; k < csSame_.length; k++) if (csSame_[k].test(t)) return value;
    for (var i = 0; i < csConverts_.length; i++) if (csConverts_[i].test(t)) return "'" + value;
    return value;
  }
  if (Array.isArray(value) && (depth || 0) < 2) {
    return value.map(function (item) { return csSheetText_(item, (depth || 0) + 1); });
  }
  return value;
}

/* ---- Added by CodeStudio: replies the page can receive ----------------------
 * google.script.run turns a reply that contains a Date into null, so dates are
 * sent as text ("2026-10-14", or "2026-10-14T09:30:00" with a time). Calls
 * between server functions keep their Dates.
 */
var csZone_ = null;
function csPlain_(value, depth) {
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return '';
    if (!csZone_) csZone_ = Session.getScriptTimeZone();
    return Utilities.formatDate(value, csZone_, "yyyy-MM-dd'T'HH:mm:ss").replace('T00:00:00', '');
  }
  if (!value || typeof value !== 'object' || (depth || 0) > 40) return value;
  var next = (depth || 0) + 1;
  if (Array.isArray(value)) return value.map(function (item) { return csPlain_(item, next); });
  var proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return value;
  var out = {};
  Object.keys(value).forEach(function (key) { out[key] = csPlain_(value[key], next); });
  return out;
}
(function (names) {
  var depth = 0;
  names.forEach(function (name) {
    var original = globalThis[name];
    if (typeof original !== 'function') return;
    globalThis[name] = function () {
      depth++;
      var result;
      try {
        result = original.apply(this, arguments);
      } finally {
        depth--;
      }
      return depth === 0 ? csPlain_(result) : result;
    };
  });
})(["apiDeleteKaryawan","apiGeneratePayroll","apiGetAbsensi","apiGetActivity","apiGetCutiIzin","apiGetDashboardData","apiGetEmployeeMonthlyReport","apiGetKaryawan","apiGetLembur","apiGetPenggajian","apiGetRegisteredFaces","apiGetSettings","apiGetUsers","apiLogin","apiRecordAttendance","apiResetFaceDescriptor","apiResetSampleData","apiResetUserPassword","apiSaveAbsensi","apiSaveCutiIzin","apiSaveFaceDescriptor","apiSaveKaryawan","apiSaveLembur","apiSaveSettings","apiSaveUser","apiToggleUser","apiUpdateCutiStatus","apiUpdateLemburStatus"]);
