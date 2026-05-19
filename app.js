const canvas = document.getElementById('memeCanvas');
const ctx = canvas.getContext('2d');
const imageInput = document.getElementById('imageInput');
const templateGrid = document.getElementById('templateGrid');

const TEMPLATE_IMAGES = [
  'PXL_20240817_130253106.jpg',
  'PXL_20240817_130259343.jpg',
  'PXL_20240817_130304718.jpg',
  'PXL_20240817_130310625.jpg',
  'PXL_20240817_130321191.jpg',
  'PXL_20240817_130322939.jpg',
  'PXL_20240817_131006193.jpg',
];
const topTextInput = document.getElementById('topText');
const bottomTextInput = document.getElementById('bottomText');
const fontSizeSlider = document.getElementById('fontSizeSlider');
const fontSizeValue = document.getElementById('fontSizeValue');
const textColorPicker = document.getElementById('textColorPicker');
const textColorValue = document.getElementById('textColorValue');
const activeTextHint = document.getElementById('activeTextHint');
const addTextBtn = document.getElementById('addTextBtn');
const customTextList = document.getElementById('customTextList');
const downloadBtn = document.getElementById('downloadBtn');
const placeholder = document.getElementById('placeholder');
const canvasWrapper = document.getElementById('canvasWrapper');

let backgroundImage = null;
let activeTextId = 'top';
let dragState = null;

const DEFAULT_TEXT_COLOR = '#ffffff';

const textBlocks = [
  { id: 'top', text: '', x: 0, y: 0, fontSize: 48, textColor: DEFAULT_TEXT_COLOR, role: 'top', draggable: false },
  { id: 'bottom', text: '', x: 0, y: 0, fontSize: 48, textColor: DEFAULT_TEXT_COLOR, role: 'bottom', draggable: false },
];

const ROLE_LABELS = {
  top: 'Text oben',
  bottom: 'Text unten',
  custom: 'Zusatztext',
};

function generateId() {
  return `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getTextBlock(id) {
  return textBlocks.find((block) => block.id === id);
}

function getActiveBlock() {
  return getTextBlock(activeTextId);
}

function setActiveText(id) {
  activeTextId = id;
  const block = getActiveBlock();
  if (!block) return;

  fontSizeSlider.value = block.fontSize;
  fontSizeValue.textContent = block.fontSize;
  textColorPicker.value = block.textColor;
  textColorValue.textContent = block.textColor.toUpperCase();
  const customIndex = block.role === 'custom'
    ? textBlocks.filter((b) => b.role === 'custom').findIndex((b) => b.id === id) + 1
    : 0;
  const label = block.role === 'custom'
    ? `Zusatztext ${customIndex}`
    : ROLE_LABELS[block.role];
  activeTextHint.textContent = `Aktiv: ${label}`;

  topTextInput.classList.toggle('active-field', id === 'top');
  bottomTextInput.classList.toggle('active-field', id === 'bottom');

  customTextList.querySelectorAll('.custom-text-item').forEach((item) => {
    item.classList.toggle('active', item.dataset.id === id);
  });

  canvasWrapper.classList.toggle('can-drag', block.draggable);
}

function getScaleFactor() {
  if (!canvas.width || !canvas.height) return 1;
  return Math.min(canvas.width, canvas.height) / 640;
}

function getEffectiveFontSize(block) {
  return block.fontSize * getScaleFactor();
}

function wrapText(text, maxWidth, fontSize) {
  if (!text.trim()) return [];

  ctx.font = `bold ${fontSize}px Impact, Arial Black, sans-serif`;
  const words = text.split(/\s+/);
  const lines = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }

  if (currentLine) lines.push(currentLine);
  return lines;
}

function getBlockLayout(block) {
  if (!backgroundImage) return { lines: [], x: 0, y: 0, lineHeight: 0, totalHeight: 0 };

  const fontSize = getEffectiveFontSize(block);
  const maxWidth = canvas.width * 0.9;
  const lines = wrapText(block.text, maxWidth, fontSize);
  const lineHeight = fontSize * 1.15;
  const totalHeight = lines.length * lineHeight;

  let x;
  let y;

  if (block.role === 'top') {
    x = canvas.width / 2;
    y = canvas.height * 0.05 + lineHeight / 2;
  } else if (block.role === 'bottom') {
    x = canvas.width / 2;
    y = canvas.height * 0.95 - totalHeight + lineHeight / 2;
  } else {
    x = block.x;
    y = block.y;
  }

  block.x = x;
  block.y = y;

  return { lines, x, y, lineHeight, totalHeight };
}

function drawMemeText(block) {
  if (!block.text.trim()) return null;

  const layout = getBlockLayout(block);
  const { lines, x, y, lineHeight } = layout;
  const fontSize = getEffectiveFontSize(block);

  ctx.font = `bold ${fontSize}px Impact, Arial Black, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = Math.max(6, fontSize / 5);
  ctx.strokeStyle = '#000';
  ctx.fillStyle = block.textColor || DEFAULT_TEXT_COLOR;

  let startY = y;
  if (block.role === 'bottom') {
    startY = y - (lines.length - 1) * lineHeight;
  }

  lines.forEach((line, index) => {
    const lineY = startY + index * lineHeight;
    ctx.strokeText(line, x, lineY);
    ctx.fillText(line, x, lineY);
  });

  return { ...layout, block };
}

function getTextBounds(block) {
  const layout = getBlockLayout(block);
  if (!layout.lines.length) return null;

  const fontSize = getEffectiveFontSize(block);
  ctx.font = `bold ${fontSize}px Impact, Arial Black, sans-serif`;
  let maxLineWidth = 0;
  layout.lines.forEach((line) => {
    maxLineWidth = Math.max(maxLineWidth, ctx.measureText(line).width);
  });

  const padding = fontSize * 0.4;
  const width = maxLineWidth + padding * 2;
  const height = layout.totalHeight + padding * 2;

  const centerY = block.role === 'bottom'
    ? layout.y - (layout.totalHeight - layout.lineHeight) / 2
    : layout.y + (layout.totalHeight - layout.lineHeight) / 2;

  return {
    left: block.x - width / 2,
    right: block.x + width / 2,
    top: centerY - height / 2,
    bottom: centerY + height / 2,
    block,
  };
}

function drawMeme() {
  if (!backgroundImage) return;

  canvas.width = backgroundImage.naturalWidth;
  canvas.height = backgroundImage.naturalHeight;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(backgroundImage, 0, 0);

  textBlocks.forEach((block) => {
    drawMemeText(block);
  });
}

function canvasCoords(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

function hitTest(coords) {
  const customBlocks = textBlocks.filter((b) => b.draggable && b.text.trim());
  for (let i = customBlocks.length - 1; i >= 0; i--) {
    const bounds = getTextBounds(customBlocks[i]);
    if (
      bounds &&
      coords.x >= bounds.left &&
      coords.x <= bounds.right &&
      coords.y >= bounds.top &&
      coords.y <= bounds.bottom
    ) {
      return customBlocks[i];
    }
  }
  return null;
}

function syncTopBottomFromInputs() {
  const top = getTextBlock('top');
  const bottom = getTextBlock('bottom');
  if (top) top.text = topTextInput.value;
  if (bottom) bottom.text = bottomTextInput.value;
}

function renderCustomTextList() {
  customTextList.innerHTML = '';
  const customBlocks = textBlocks.filter((b) => b.role === 'custom');

  customBlocks.forEach((block, index) => {
    const li = document.createElement('li');
    li.className = 'custom-text-item';
    li.dataset.id = block.id;
    if (block.id === activeTextId) li.classList.add('active');

    const input = document.createElement('input');
    input.type = 'text';
    input.value = block.text;
    input.placeholder = `Zusatztext ${index + 1}`;
    input.maxLength = 200;

    input.addEventListener('focus', () => setActiveText(block.id));
    input.addEventListener('input', () => {
      block.text = input.value;
      drawMeme();
    });

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-remove';
    removeBtn.textContent = 'Entfernen';
    removeBtn.addEventListener('click', () => {
      const idx = textBlocks.findIndex((b) => b.id === block.id);
      if (idx !== -1) textBlocks.splice(idx, 1);
      if (activeTextId === block.id) setActiveText('top');
      renderCustomTextList();
      drawMeme();
    });

    li.appendChild(input);
    li.appendChild(removeBtn);
    customTextList.appendChild(li);
  });
}

function enableControls(enabled) {
  addTextBtn.disabled = !enabled;
  downloadBtn.disabled = !enabled;
  placeholder.classList.toggle('hidden', enabled);
  canvas.classList.toggle('visible', enabled);
  canvasWrapper.classList.toggle('has-image', enabled);
}

function updateTemplateSelection(src) {
  templateGrid.querySelectorAll('.template-btn').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.src === src);
    btn.setAttribute('aria-selected', btn.dataset.src === src ? 'true' : 'false');
  });
}

function loadBackgroundFromSrc(src) {
  const img = new Image();
  img.onload = () => {
    backgroundImage = img;
    enableControls(true);
    setActiveText(activeTextId);
    drawMeme();
  };
  img.onerror = () => {
    console.error('Bild konnte nicht geladen werden:', src);
  };
  img.src = src;
}

function loadTemplate(filename) {
  const src = `assets/${filename}`;
  imageInput.value = '';
  updateTemplateSelection(src);
  loadBackgroundFromSrc(src);
}

function loadUploadedFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    updateTemplateSelection(null);
    loadBackgroundFromSrc(reader.result);
  };
  reader.readAsDataURL(file);
}

function initTemplateGrid() {
  templateGrid.innerHTML = '';

  TEMPLATE_IMAGES.forEach((filename, index) => {
    const src = `assets/${filename}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'template-btn';
    btn.dataset.src = src;
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', 'false');
    btn.title = `Vorlage ${index + 1}`;

    const img = document.createElement('img');
    img.src = src;
    img.alt = `Vorlage ${index + 1}`;
    img.loading = 'lazy';

    const label = document.createElement('span');
    label.className = 'template-name';
    label.textContent = `Vorlage ${index + 1}`;

    btn.append(img, label);
    btn.addEventListener('click', () => loadTemplate(filename));
    templateGrid.appendChild(btn);
  });
}

imageInput.addEventListener('change', (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  loadUploadedFile(file);
});

topTextInput.addEventListener('focus', () => setActiveText('top'));
bottomTextInput.addEventListener('focus', () => setActiveText('bottom'));

topTextInput.addEventListener('input', () => {
  syncTopBottomFromInputs();
  drawMeme();
});

bottomTextInput.addEventListener('input', () => {
  syncTopBottomFromInputs();
  drawMeme();
});

fontSizeSlider.addEventListener('input', () => {
  const block = getActiveBlock();
  if (!block) return;
  block.fontSize = Number(fontSizeSlider.value);
  fontSizeValue.textContent = block.fontSize;
  drawMeme();
});

textColorPicker.addEventListener('input', () => {
  const block = getActiveBlock();
  if (!block) return;
  block.textColor = textColorPicker.value;
  textColorValue.textContent = block.textColor.toUpperCase();
  drawMeme();
});

addTextBtn.addEventListener('click', () => {
  if (!backgroundImage) return;

  const id = generateId();
  const active = getActiveBlock();
  const block = {
    id,
    text: 'Neuer Text',
    x: backgroundImage.naturalWidth / 2,
    y: backgroundImage.naturalHeight / 2,
    fontSize: Number(fontSizeSlider.value),
    textColor: active?.textColor || DEFAULT_TEXT_COLOR,
    role: 'custom',
    draggable: true,
  };

  textBlocks.push(block);
  renderCustomTextList();
  setActiveText(id);
  drawMeme();
});

canvas.addEventListener('mousedown', (event) => {
  if (!backgroundImage) return;

  const coords = canvasCoords(event);
  const hit = hitTest(coords);

  if (hit) {
    setActiveText(hit.id);
    dragState = {
      block: hit,
      offsetX: coords.x - hit.x,
      offsetY: coords.y - hit.y,
    };
    canvasWrapper.classList.add('dragging');
  }
});

canvas.addEventListener('mousemove', (event) => {
  if (!dragState) return;

  const coords = canvasCoords(event);
  dragState.block.x = coords.x - dragState.offsetX;
  dragState.block.y = coords.y - dragState.offsetY;
  drawMeme();
});

function endDrag() {
  if (dragState) {
    dragState = null;
    canvasWrapper.classList.remove('dragging');
  }
}

canvas.addEventListener('mouseup', endDrag);
canvas.addEventListener('mouseleave', endDrag);

downloadBtn.addEventListener('click', () => {
  if (!backgroundImage) return;

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'meme.png';
    link.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
});

initTemplateGrid();
setActiveText('top');
