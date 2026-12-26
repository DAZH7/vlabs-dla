// =============================================================
// Модель данных
// =============================================================
let groups = [];               // [{ number, name, pairs: [{key, value}] }]
let activeGroupIndex = -1;     // индекс группы на TabPage2
let activePairIndex = -1;      // индекс пары на TabPage3; -1 = новая пара

// =============================================================
// Тема
// =============================================================
function updateThemeButton() {
    const dark = document.getElementById('theme-dark');
    const btn = document.getElementById('themeToggle');
    if (!btn) return;
    btn.textContent = (!dark.disabled) ? '☀️' : '🌙';
}
function applyTheme(theme) {
    const light = document.getElementById('theme-light');
    const dark = document.getElementById('theme-dark');
    const isDark = theme === 'dark';
    dark.disabled = !isDark;
    light.disabled = isDark;
    updateThemeButton();
    try {
        localStorage.setItem('theme', theme);
    } catch (e) { }
}
function toggleTheme() {
    const dark = document.getElementById('theme-dark');
    applyTheme(!dark.disabled ? 'light' : 'dark');
}

// =============================================================
// Навигация между экранами
// =============================================================
function showPage(pageId) {
    ['tabPage1', 'tabPage2', 'tabPage3'].forEach(id => {
        document.getElementById(id).classList.toggle('hidden', id !== pageId);
    });
    window.scrollTo(0, 0);
}

function goToPage1() {
    activeGroupIndex = -1;
    activePairIndex = -1;
    renderPage1();
    showPage('tabPage1');
}

function goToPage2() {
    activePairIndex = -1;
    renderPage2();
    showPage('tabPage2');
}

// =============================================================
// Утилиты
// =============================================================
function escapeHtml(s) {
    if (s === null || s === undefined) return '';
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function getCurDateStr() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0'); // месяцы идут с 0
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');

    return `${year}-${month}-${day}-${hours}-${minutes}`;
}
// =============================================================
// TabPage1 — список групп
// =============================================================
function renderPage1() {
  const list = document.getElementById('groupsList');

  if (groups.length === 0) {
    list.innerHTML = '<p class="empty">Нет групп. Нажмите «Добавить группу».</p>';
    return;
  }

  list.innerHTML = groups.map((g, gi) => `
    <div class="card" data-gi="${gi}" onclick="openGroup(${gi})">
      <div class="card-main">
        <div class="card-title">${escapeHtml(g.name) || '<span class="muted">Без имени</span>'}</div>
        <div class="card-sub">Группа № ${escapeHtml(g.number) || '—'} · пар: ${g.pairs.length}</div>
      </div>
      <div class="card-arrow">›</div>
    </div>
  `).join('');

  // Сохраняем введённый фильтр после перерисовки
  applyGroupFilter();
}
// =============================================================
// Фильтр групп на TabPage1
// =============================================================
let groupFilter = '';

function applyGroupFilter() {
  const input = document.getElementById('groupSearchInput');
  groupFilter = (input.value || '').trim().toLowerCase();

  const clearBtn = document.getElementById('groupSearchClear');
  clearBtn.style.display = groupFilter ? 'flex' : 'none';

  const list = document.getElementById('groupsList');
  const cards = list.querySelectorAll('.card');
  let visible = 0;

  cards.forEach(card => {
    // card.dataset.gi — индекс группы, ставится в renderPage1
    const gi = Number(card.dataset.gi);
    const g = groups[gi];
    if (!g) { card.style.display = 'none'; return; }

    const haystack = `${g.number || ''} ${g.name || ''}`.toLowerCase();
    const match = !groupFilter || haystack.includes(groupFilter);
    card.style.display = match ? '' : 'none';
    if (match) visible++;
  });

  // Пустое состояние: либо нет групп, либо фильтр ничего не нашёл
  let emptyEl = list.querySelector('.empty');
  if (visible === 0) {
    if (!emptyEl) {
      emptyEl = document.createElement('p');
      emptyEl.className = 'empty';
      list.appendChild(emptyEl);
    }
    emptyEl.textContent = groups.length === 0
      ? 'Нет групп. Нажмите «Добавить группу».'
      : 'Ничего не найдено по фильтру.';
  } else if (emptyEl) {
    emptyEl.remove();
  }
}

function clearGroupFilter() {
  const input = document.getElementById('groupSearchInput');
  input.value = '';
  applyGroupFilter();
  input.focus();
}
/*
function renderPage1() {
    const list = document.getElementById('groupsList');
    if (groups.length === 0) {
        list.innerHTML = '<p class="empty">Нет групп. Нажмите «Добавить группу».</p>';
        return;
    }

    list.innerHTML = groups.map((g, gi) => `
    <div class="card" onclick="openGroup(${gi})">
      <div class="card-main">
        <div class="card-title">${escapeHtml(g.name) || '<span class="muted">Без имени</span>'}</div>
        <div class="card-sub">Группа № ${escapeHtml(g.number) || '—'} · пар: ${g.pairs.length}</div>
      </div>
      <div class="card-arrow">›</div>
    </div>
  `).join('');
}
*/
function addGroup() {
    const dtchanged = getCurDateStr();
    const newname = " group at " + dtchanged;
    groups.push({ number: generateUUIDv4(), name: newname, dtchanged: dtchanged, pairs: [] });
    renderPage1();
}

function openGroup(gi) {
    activeGroupIndex = gi;
    renderPage2();
    showPage('tabPage2');
}

// =============================================================
// TabPage2 — список пар (ключ-значение) выбранной группы
// =============================================================
function renderPage2() {
    const g = groups[activeGroupIndex];
    if (!g) { goToPage1(); return; }

    document.getElementById('page2Title').textContent = g.name || 'Группа';
    document.getElementById('groupNumberInput').value = g.number;
    document.getElementById('groupNameInput').value = g.name;
    document.getElementById('groupDtchanged').value = g.dtchanged; //*** 

    const list = document.getElementById('pairsList');
    if (g.pairs.length === 0) {
        list.innerHTML = '<p class="empty">Пар пока нет. Нажмите «Добавить пару».</p>';
        return;
    }
    
    //
    list.innerHTML = g.pairs.map((p, pi) => `
    <div class="card" onclick="openPair(${pi})">
      <div class="card-main">
        <div class="card-title">${escapeHtml(p.key) || '<span class="muted">Без ключа</span>'}</div>
        <!--<div class="card-sub">${escapeHtml(p.value) || '<span class="muted">пустое значение</span>'}</div>-->
        <div class="card-sub">${escapeHtml(p.dtchanged) || ('<span class="muted">' + getCurDateStr() +'</span>')}</div>
      </div>
      <div class="card-arrow">›</div>
    </div>
  `).join('');
}

// Поля номера/имени группы на TabPage2 — сохраняем сразу при вводе
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('groupNumberInput').addEventListener('input', e => {
        if (activeGroupIndex < 0) return;
        groups[activeGroupIndex].number = e.target.value;
    });
    document.getElementById('groupNameInput').addEventListener('input', e => {
        if (activeGroupIndex < 0) return;
        groups[activeGroupIndex].name = e.target.value;
        document.getElementById('page2Title').textContent = e.target.value || 'Группа';
    });
});

function openNewPair() {
    activePairIndex = -1;
    renderPage3();
    showPage('tabPage3');
}

function openPair(pi) {
    activePairIndex = pi;
    renderPage3();
    showPage('tabPage3');
}

// =============================================================
// TabPage3 — форма пары ключ / значение
// =============================================================
function renderPage3() {
    const g = groups[activeGroupIndex];
    if (!g) { goToPage1(); return; }

    
    let lpairs = 0;
    if(g.pairs)
        lpairs = g.pairs.length+1;
    const id = ""+groups.length+"."+lpairs;
    const newname = "заметка №"+id;
    const isNew = activePairIndex < 0;
    const pair = isNew ? { key: id, value: newname, dtchanged: getCurDateStr() } : g.pairs[activePairIndex]; //***

    document.getElementById('page3Title').textContent = isNew ? 'Новая пара' : 'Редактирование';
    document.getElementById('pairKeyInput').value = pair.key;
    document.getElementById('pairValueInput').value = pair.value;
    document.getElementById('pairLabelDtChanhed').value = pair.dtchanged;//***

    // Кнопка "Копировать" не нужна для новой пустой пары
    document.getElementById('copyValueBtn').style.display = isNew ? 'none' : 'block';
}

// Синхронизация значений полей с моделью по мере ввода
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('pairKeyInput').addEventListener('input', e => {
        if (activeGroupIndex < 0) return;
        if (activePairIndex >= 0) {
            groups[activeGroupIndex].pairs[activePairIndex].key = e.target.value;
        }
    });
    document.getElementById('pairValueInput').addEventListener('input', e => {
        if (activeGroupIndex < 0) return;
        if (activePairIndex >= 0) {
            groups[activeGroupIndex].pairs[activePairIndex].value = e.target.value;
        }
    });
});

function onSavePair() {
    const g = groups[activeGroupIndex];
    if (!g) { goToPage1(); return; }

    const key = document.getElementById('pairKeyInput').value.trim();
    const value = document.getElementById('pairValueInput').value;
    const dtchanged = getCurDateStr();

    if (!key) {
        alert('Введите ключ');
        document.getElementById('pairKeyInput').focus();
        return;
    }

    if (activePairIndex < 0) {
        // новая пара
        g.pairs.push({ key, value, dtchanged }); //***
        activePairIndex = g.pairs.length - 1;
        document.getElementById('page3Title').textContent = 'Редактирование';
        document.getElementById('copyValueBtn').style.display = 'block';
    } else {
        // уже существующая — значения уже синхронизированы
        g.pairs[activePairIndex].key = key;
        g.pairs[activePairIndex].value = value;
        g.pairs[activePairIndex].dtchanged = dtchanged; //***
    }

    const btn = document.getElementById('savePairBtn');
    const old = btn.textContent;
    btn.textContent = '✓ Сохранено';
    btn.disabled = true;
    setTimeout(() => { btn.textContent = old; btn.disabled = false; }, 800);
}

async function onCopyValue() {
    const g = groups[activeGroupIndex];
    if (!g || activePairIndex < 0) return;
    const value = g.pairs[activePairIndex].value;

    if (!value) {
        alert('Значение пустое — нечего копировать');
        return;
    }

    let ok = false;
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(value);
            ok = true;
        } else {
            const ta = document.createElement('textarea');
            ta.value = value;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            ok = document.execCommand('copy');
            document.body.removeChild(ta);
        }
    } catch (e) { ok = false; }

    const btn = document.getElementById('copyValueBtn');
    const old = btn.textContent;
    if (ok) {
        btn.textContent = '✓ Скопировано';
        btn.disabled = true;
        setTimeout(() => { btn.textContent = old; btn.disabled = false; }, 800);
    } else {
        alert('Не удалось скопировать в буфер обмена');
    }
}

// =============================================================
// CSV: сохранение и загрузка
// =============================================================
function saveToFile() {

    try {
        const password = idpasswordi.value;

        if (!password) {
            alert("STOP: Введите пароль!");
            return;
        }

        const utf8 = new TextEncoder();
        const secret_key_blob = utf8.encode(password);

        iv = get_random_bytes(16);
        blob = buildCsvBytes(groups);

        const AES_pkcs5_obj = new InfoSafe.AESPkcs5(secret_key_blob, InfoSafe.MODE_CBC, iv);
        const encrypted_message = AES_pkcs5_obj.encryptBlob(blob)

        const towtireblob = concatBytes(iv, encrypted_message);
        saveCsvBinary(towtireblob);

        
    } catch (e)
    {
        alert(e.message + "\n" + e.stack);
    }
    idpasswordi.value = "";
}
function concatBytes(a, b) {
    const result = new Uint8Array(a.length + b.length);
    result.set(a, 0);
    result.set(b, a.length);
    return result;
}

// Пример
const arr1 = new Uint8Array([1, 2, 3]);
const arr2 = new Uint8Array([4, 5, 6]);
const merged = concatBytes(arr1, arr2);
console.log(merged); // Uint8Array(6) [1, 2, 3, 4, 5, 6]
/**
 * Возвращает массив из n криптографически случайных байт (0..255).
 *
 * @param {number} n — количество байт
 * @returns {Uint8Array}
 */
function get_random_bytes(n = 16) {
    if (!Number.isInteger(n) || n < 0) {
        throw new RangeError('n должно быть неотрицательным целым числом');
    }
    if (n > 65536) {
        // Web Crypto за один вызов принимает максимум 65536 байт
        throw new RangeError('n не должно превышать 65536');
    }
    const bytes = new Uint8Array(n);
    crypto.getRandomValues(bytes);
    return bytes;
}

/**
 * Собирает двоичные данные CSV в формате входного файла.
 *
 * @param {Array<{number:string, name:string, pairs:Array<{key:string,value:string}>}>} groups
 * @param {Object} [options]
 * @param {boolean} [options.withBom=true]        — добавить UTF-8 BOM (EF BB BF)
 * @param {string}  [options.encoding='utf-8']    — 'utf-8' | 'windows-1251'
 * @param {string}  [options.eol='\n']            — конец строки: '\n' или '\r\n'
 * @param {string}  [options.gDtChanged='']       — значение gDtChanged для всех строк группы
 * @param {string}  [options.iDtChanged='']       — значение iDtChanged для всех пар
 * @param {boolean} [options.quoteAll=false]      — заключать все поля в кавычки
 * @returns {Uint8Array}                          — готовые бинарные данные
 */
function buildCsvBytes(groups, options = {}) {
    const {
        withBom = true,
        encoding = 'utf-8',
        eol = '\n',
        gDtChanged = '',
        iDtChanged = '',
        quoteAll = false,
    } = options;

    const header = ['gid', 'gname', 'gDtChanged', 'iname', 'ivalue', 'iDtChanged'];
    const lines = [header.join(';')];
    const dtchanged = getCurDateStr();
    for (const g of groups) {
        // Если у группы нет пар — всё равно пишем строку группы с пустыми iname/ivalue,
        // чтобы группа не потерялась при обратном чтении
        if (!g.pairs || g.pairs.length === 0) {
            lines.push([
                g.number || '',
                encodeUtf8Base64(g.name || ''),
                encodeUtf8Base64(g.dtchanged || dtchanged),
                '', '', '',
            ].map(v => csvField(v, quoteAll)).join(';'));
            continue;
        }

        for (const p of g.pairs) {
            lines.push([
                g.number || '',
                encodeUtf8Base64(g.name || ''),
                encodeUtf8Base64(g.dtchanged || dtchanged),
                encodeUtf8Base64(p.key || ''),
                encodeUtf8Base64(p.value || ''),
                encodeUtf8Base64(p.dtchanged || dtchanged),
            ].map(v => csvField(v, quoteAll)).join(';'));
        }
    }

    const text = lines.join(eol);

    // --- Кодирование в байты ---
    let bodyBytes;
    if (encoding === 'utf-8') {
        bodyBytes = new TextEncoder().encode(text);      // TextEncoder умеет только UTF-8
    } else if (encoding === 'windows-1251') {
        bodyBytes = encodeCp1251(text);                  // ручной маппинг (см. ниже)
    } else {
        throw new Error('Неподдерживаемая кодировка: ' + encoding);
    }

    // --- BOM для UTF-8 (опционально) ---
    if (withBom && encoding === 'utf-8') {
        const out = new Uint8Array(3 + bodyBytes.length);
        out.set([0xEF, 0xBB, 0xBF], 0);
        out.set(bodyBytes, 3);
        return out;
    }

    return bodyBytes;
}

/**
 * Экранирует поле по RFC 4180: оборачивает в кавычки,
 * если содержит ';', '"', '\n' или '\r'. quoteAll = true — всегда в кавычках.
 */
function csvField(value, quoteAll) {
    const s = String(value ?? '');
    const needQuote = quoteAll || /[;"\n\r]/.test(s);
    if (!needQuote) return s;
    return '"' + s.replace(/"/g, '""') + '"';
}

function saveCsvBinary(bytes, filename = 'data.csv', mime = 'text/csv') {

    const blob = new Blob([bytes], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
function writeTextFileCSV(csv)
{
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'data.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
function loadFromFileFromBlob(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();

        reader.onload = (event) => {
            const buffer = event.target.result; 
            Loading(buffer, event, idpasswordi.value);
        };

        reader.onerror = () => {
            alert("STOP: Ошибка чтения файла >>> "+ reader.error);
        };
                
        reader.readAsArrayBuffer(file);    
    }
function Loading(buffer, event, password) {
    try {

        const bytes = new Uint8Array(buffer);
        const l = bytes.length;
        const iv = bytes.slice(0, 16);
        const blob = bytes.slice(16);

        if (iv.length !== 16) throw new Error("Error: Для CBC нужен IV длиной 16 байт");
        
        const utf8 = new TextEncoder();
        const secret_key_blob = utf8.encode(password);

        const AES_pkcs5_obj = new InfoSafe.AESPkcs5(secret_key_blob, InfoSafe.MODE_CBC, iv);

        const decrypted_blob = AES_pkcs5_obj.decryptBlob(blob);

        const decoderutf8 = new TextDecoder('utf-8');
        const decrypted_message = decoderutf8.decode(decrypted_blob);

        const rows = readCsvTable(decrypted_message);
        groups = rowsToGroups(rows);

        // Обновляем глобальную модель и перерисовываем
        renderPage1();
        showPage('tabPage1');

        event.target.value = '';
    }
    catch (e)
    {
        alert("STOP: " + e.message);
    }
    idpasswordi.value = "";
}
function generateUUIDv4() {
    // Генерируем 16 случайных байт
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);

    // Устанавливаем версию (4) — старшие 4 бита 7-го байта
    bytes[6] = (bytes[6] & 0x0f) | 0x40;

    // Устанавливаем вариант (RFC 4122) — старшие 2 бита 9-го байта
    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    // Преобразуем в hex-строку
    const hex = [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');

    // Форматируем: 8-4-4-4-12
    return (
        hex.slice(0, 8) + '-' +
        hex.slice(8, 12) + '-' +
        hex.slice(12, 16) + '-' +
        hex.slice(16, 20) + '-' +
        hex.slice(20, 32)
    );
}

function AppendText(message) {
    textareaFile.value += message+"\n";
    return message;
}

/**
 * Преобразует массив записей readCsvTable() в структуру групп приложения.
 * Группа идентифицируется по gid, пары — по iname/ivalue внутри группы.
 * Одинаковые gid объединяются; порядок групп — по первому появлению.
 *
 * param {Array} rows — результат readCsvTable()
 * returns {Array<{ number: string, name: string, pairs: Array<{key: string, value: string}> }>}
 */
function rowsToGroups(rows) {
    const byGid = new Map();
    const order = [];
    //--------------------------------------------------------------------
    //['gid', 'gname', 'gDtChanged', 'iname', 'ivalue', 'iDtChanged'];
    //--------------------------------------------------------------------
    for (const r of rows) {
        const gid = (r.gid || '').trim();
        if (!gid) continue; // строка без gid — пропускаем


        let g = byGid.get(gid);
        if (!g) {
            g = { number: gid, name: r.gname || '', dtchanged: r.gDtChanged || '', pairs: [] }; //***
            byGid.set(gid, g);
            order.push(gid);
        } else if (!g.name && r.gname) {
            // если имя группы появилось позже — дополняем
            g.name = r.gname;
        }

        // Пара ключ-значение: добавляем, если iname непустой
        const iname = (r.iname || '').trim();
        if (iname) {
            g.pairs.push({ key: iname, value: r.ivalue || '', dtchanged: r.iDtChanged || '' });
        }
    }

    return order.map(gid => byGid.get(gid));
}
/**
 * Читает CSV-файл формата:
 *   gid;gname;gDtChanged;iname;ivalue;iDtChanged
 * и возвращает массив записей (по одной на строку данных).
 *
 * param {File|Blob} file — файл, полученный из <input type="file">
 * returns {Promise<Array<{
 *   gid: string, gname: string, gDtChanged: string,
 *   iname: string, ivalue: string, iDtChanged: string
 * }>>}
 */
function readCsvTable(text/*file*/) {
    //const buffer = await file.arrayBuffer();

    // --- 1. Декодирование: UTF-8 с фолбэком на windows-1251 ---
    // let text;
    // try {
    //     text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    // } catch (e) {
    //     text = new TextDecoder('windows-1251').decode(buffer);
    // }
    if (!text) return;

    // Убираем BOM, если он остался
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);

    // --- 2. Разбиение на строки ---
    const lines = text.split(/\r?\n/).filter(l => l.trim() !== '');
    if (lines.length === 0) return [];

    // --- 3. Разбор заголовка ---
    const header = splitCsvLine(lines[0]).map(s => s.trim());
    const expected = ['gid', 'gname', 'gDtChanged', 'iname', 'ivalue', 'iDtChanged'];
    const missing = expected.filter(col => !header.includes(col));
    if (missing.length) {
        throw new Error('В заголовке CSV отсутствуют колонки: ' + missing.join(', '));
    }
    const colIndex = {};
    expected.forEach(name => { colIndex[name] = header.indexOf(name); });

    // --- 4. Разбор строк данных ---
    const rows = [];
    for (let i = 1; i < lines.length; i++) {
        const cells = splitCsvLine(lines[i]);
        const row = {};
        for (const name of expected) {
            const idx = colIndex[name];
            let colval = idx >= 0 && idx < cells.length ? cells[idx] : ''; 
            if (name != 'gid')
                colval = decodeBase64Utf8(colval);
            row[name] = colval;

        }
        rows.push(row);
    }
    return rows;
}

function decodeBase64Utf8(base64) {
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes);
}

function encodeUtf8Base64(str) {
    const bytes = new TextEncoder().encode(str);       // строка → UTF-8 байты
    let binary = '';
    for (const b of bytes) binary += String.fromCharCode(b);
    return btoa(binary);                               // байты → Base64
}

/**
 * Разбивает одну CSV-строку по ';' с поддержкой полей в двойных кавычках
 * (внутри кавычек ';' и '""' обрабатываются по стандарту RFC 4180).
 */
function splitCsvLine(line) {
    const result = [];
    let cur = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const ch = line[i];

        if (inQuotes) {
            if (ch === '"') {
                if (line[i + 1] === '"') {        // экранированная кавычка ""
                    cur += '"';
                    i++;
                } else {
                    inQuotes = false;               // закрывающая кавычка
                }
            } else {
                cur += ch;
            }
        } else {
            if (ch === '"') {
                inQuotes = true;                  // открывающая кавычка
            } else if (ch === ';') {
                result.push(cur);
                cur = '';
            } else {
                cur += ch;
            }
        }
    }
    result.push(cur);
    return result;
}

function loadFromFile(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = e => {
        const lines = e.target.result.split(/\r?\n/).filter(l => l.trim() !== '');
        const newGroups = [];
        const groupByNum = {};

        lines.forEach(line => {
            const parts = line.split(';');
            const tag = (parts[0] || '').trim();

            if (tag === 'group') {
                const g = { number: parts[1] || '', name: parts[2] || '', pairs: [] };
                newGroups.push(g);
                groupByNum[g.number] = g;
            } else if (tag === 'keyvalue') {
                const num = parts[1] || '';
                const key = parts[2] || '';
                const value = parts.slice(3).join(';');
                let g = groupByNum[num];
                if (!g) {
                    g = { number: num, name: '', pairs: [] };
                    newGroups.push(g);
                    groupByNum[num] = g;
                }
                g.pairs.push({ key, value });
            }
        });

        groups = newGroups;
        clearGroupFilter(); 
        renderPage1();
        showPage('tabPage1');
        event.target.value = '';
    };
    reader.readAsText(file, 'utf-8');
}

// =============================================================
// Инициализация
// =============================================================
document.addEventListener('DOMContentLoaded', () => {
    updateThemeButton();
    renderPage1();
    showPage('tabPage1');
});
