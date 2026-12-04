'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { validatePersonalSvg } = require('./personal-palette.cjs');
const { PERSONAL_LEGACY_SVGS } = require('./personal-legacy-svgs.cjs');

const relativePath = (folder, file) => path.relative(folder, file).split(path.sep).join('/');
const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
const isSvg = filename => /\.svg$/i.test(filename);
const sceneFor = filename => filename.replace(/\.svg$/i, '.excalidraw');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const nonDiagramKinds = new Set(['document-reconstruction', 'editorial-adaptation', 'ui-reconstruction', 'icon', 'illustration', 'poster']);

function svgMaterial(bytes) {
  const tag = /^\s*(?:(?:<\?xml\s[^<>]*\?>|<!--[\s\S]*?-->)\s*)*<svg\b((?:[^<>"']|"[^"<]*"|'[^'<]*')*)>/u.exec(bytes.toString('utf8'))?.[1] || '';
  const material = {};
  for (const [, key, double, single] of tag.matchAll(/\s+([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    if (key === 'data-material-kind') material.kind = double ?? single;
    if (key === 'data-stage-source') material.source = double ?? single;
  }
  return material;
}

function declaredDiagram(material) {
  return material.source === 'excalidraw' || material.kind === 'diagram';
}

function registry(record, name, readEntry) {
  const file = path.join(path.dirname(record.source), name);
  if (!fs.existsSync(file)) return new Map();
  record.dependencies.add(file);
  const fail = detail => { const error = new Error(file + ': ' + detail); error.watchFiles = [file]; throw error; };
  let json;
  try { json = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { fail(error.message); }
  if (!isObject(json)) fail('자산 경로를 키로 하는 JSON 객체가 필요합니다');
  return new Map(Object.entries(json).map(([key, entry]) => {
    const location = detail => fail(key + ': ' + detail);
    if (!isRelative(key)) location('슬라이드 폴더 기준의 정규화한 로컬 경로가 필요합니다');
    return [key, readEntry(entry, location, key)];
  }));
}

function isRelative(value) {
  return typeof value === 'string' && value.trim() === value && value.length > 0 && !/[\u0000-\u001f\\?#]/.test(value) &&
    !value.startsWith('/') && !/^[a-z][a-z\d+.-]*:/i.test(value) && path.posix.normalize(value) === value && !value.endsWith('/');
}

function sourceUrl(value) {
  if (typeof value !== 'string' || !/^https:\/\//.test(value) || /\s/.test(value)) return false;
  try {
    const parsed = new URL(value);
    return Boolean(parsed.hostname && !parsed.username && !parsed.password);
  } catch (_) { return false; }
}

function loadPersonalAssets(record) {
  const directory = path.dirname(record.source);
  const legacySvgs = PERSONAL_LEGACY_SVGS[record.relativeSource] || {};
  const diagrams = registry(record, 'stage-diagrams.json', (source, fail, svg) => {
    if (!isSvg(svg) || source !== sceneFor(svg)) fail('같은 폴더에 같은 이름의 .excalidraw 원본 경로를 지정하세요');
    return source;
  });
  const knownDiagram = filename => diagrams.has(relativePath(directory, filename));
  const materialNames = new Set(record.materials.map(document => relativePath(directory, document.source)));
  const variants = registry(record, 'stage-variants.json', (input, fail) => {
    const item = typeof input === 'string' ? { src: input } : input;
    if (!isObject(item) || Object.keys(item).some(key => !['src', 'alt'].includes(key)) || !isRelative(item.src) || !isSvg(item.src)) fail('개인 테마용 로컬 .svg 경로가 필요합니다');
    if (item.alt !== undefined && (typeof item.alt !== 'string' || !item.alt.trim() || /[\r\n]/.test(item.alt))) fail('alt는 비어 있지 않은 한 줄이어야 합니다');
    return item;
  });
  for (const [source, { src }] of variants) {
    if (!isSvg(source) || source === src || variants.has(src)) throw new Error(path.join(directory, 'stage-variants.json') + ': ' + source + ': 대체 관계는 서로 다른 두 SVG의 한 단계 관계여야 합니다');
  }
  const evidence = registry(record, 'stage-evidence.json', (item, fail) => {
    if (!isObject(item) || Object.keys(item).some(key => !['kind', 'source', 'sha256', 'slides', 'materials'].includes(key))) fail('원본의 kind, source, sha256 및 사용 범위를 지정하세요');
    if (!['photo', 'ui-capture', 'video'].includes(item.kind) || !sourceUrl(item.source) || typeof item.sha256 !== 'string' || !/^[a-f\d]{64}$/.test(item.sha256)) fail('photo, ui-capture 또는 video와 HTTPS 원출처, 64자리 SHA-256이 필요합니다');
    const slides = item.slides === undefined ? [] : item.slides;
    const materials = item.materials === undefined ? [] : item.materials;
    if (!Array.isArray(slides) || !slides.every(slide => Number.isInteger(slide) && slide >= 1 && slide <= record.deck.slides.length) || new Set(slides).size !== slides.length) fail('slides는 중복 없는 실제 1기반 장 번호 목록이어야 합니다');
    if (!Array.isArray(materials) || !materials.every(name => materialNames.has(name)) || new Set(materials).size !== materials.length) fail('materials는 중복 없는 실제 materials/*.md 목록이어야 합니다');
    if (!slides.length && !materials.length) fail('slides나 materials로 원본 사용 범위를 지정하세요');
    return { ...item, slides, materials };
  });
  const checked = new Set();
  const excerpts = new Map();
  return {
    variantFor(filename) { return variants.get(relativePath(directory, filename)); },
    validate(bytes, filename, context, ref, anchor, fail, { editableSource, originalFilename = filename, originalBytes = bytes, projectExcerpt = false } = {}) {
      const video = ref.kind === 'video';
      if (!video && isSvg(filename)) {
        const material = svgMaterial(bytes);
        const originalDiagram = originalFilename !== filename && isSvg(originalFilename) &&
          (knownDiagram(originalFilename) || declaredDiagram(svgMaterial(originalBytes)));
        const diagram = knownDiagram(filename) || declaredDiagram(material) || originalDiagram;
        if (ref.kind === 'link' && !diagram && !editableSource) return;
        if (anchor && !/^[a-zA-Z_][\w.:-]*$/.test(anchor)) fail('개인 SVG에 viewBox를 바꾸는 fragment를 붙일 수 없습니다', [filename]);
        if (!editableSource && diagram) {
          const scene = sceneFor(originalDiagram ? originalFilename : filename);
          fail('개인 도식의 편집 가능한 .excalidraw 원본이 필요합니다: ' + scene, [filename, scene]);
        }
        if (!checked.has(filename) || (projectExcerpt && !excerpts.has(filename))) {
          try {
            const excerpt = validatePersonalSvg(bytes, filename, { projectExcerpt });
            if (projectExcerpt) excerpts.set(filename, excerpt);
          }
          catch (error) { fail(error.message, [filename]); }
          checked.add(filename);
        }
        if (!editableSource) {
          const legacyDigest = legacySvgs[relativePath(directory, filename)];
          const allowed = legacyDigest ? sha256(bytes) === legacyDigest : nonDiagramKinds.has(material.kind);
          if (!allowed) {
            const scene = sceneFor(filename);
            fail('개인 도식에는 .excalidraw 원본이 필요합니다. 문서·UI 재구성, 아이콘, 일러스트, 포스터 SVG에는 data-material-kind를 지정하세요', [filename, scene]);
          }
        }
        return excerpts.get(filename);
      }
      if (ref.kind === 'link') return;
      const key = relativePath(directory, filename);
      const asset = evidence.get(key);
      const watchFiles = [filename, path.join(directory, 'stage-evidence.json')];
      if (video ? !isVideo(filename, bytes) : !isRaster(filename, bytes)) fail(video ? '개인 발표 영상은 원본 MP4·WebM이어야 합니다' : '개인 발표 이미지는 팔레트 SVG 또는 원본 JPEG·PNG·WebP여야 합니다', watchFiles);
      if (!asset || (asset.kind === 'video') !== video) fail('원본 사진·UI 캡처·영상을 stage-evidence.json에 맞는 출처와 kind로 등록하세요', watchFiles);
      if (context.material ? !asset.materials.includes(relativePath(directory, context.source)) : !asset.slides.includes(context.slide)) fail('stage-evidence.json에 이 장 또는 학습 자료의 사용 범위가 없습니다', watchFiles);
      if (checked.has(filename)) return;
      if (sha256(bytes) !== asset.sha256) fail('stage-evidence.json SHA-256이 원본 바이트와 다릅니다', watchFiles);
      checked.add(filename);
    }
  };
}

function isRaster(filename, bytes) {
  const extension = path.extname(filename).toLowerCase();
  if (extension === '.jpg' || extension === '.jpeg') return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (extension === '.png') return bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) && bytes.toString('ascii', 12, 16) === 'IHDR';
  if (extension === '.webp') return bytes.length >= 20 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  return false;
}

function isVideo(filename, bytes) {
  const extension = path.extname(filename).toLowerCase();
  if (extension === '.mp4') {
    return bytes.length >= 16 && bytes.toString('ascii', 4, 8) === 'ftyp' && /^(?:isom|iso[2-9]|mp4[12]|avc1|M4V )$/.test(bytes.toString('ascii', 8, 12));
  }
  if (extension === '.webm') {
    return bytes.length >= 16 && bytes.subarray(0, 4).equals(Buffer.from('1a45dfa3', 'hex')) && bytes.subarray(4, 128).includes(Buffer.from('4282847765626d', 'hex'));
  }
  return false;
}

module.exports = { loadPersonalAssets };
