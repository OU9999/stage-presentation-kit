'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { PERSONAL_PALETTE, validatePersonalSvg } = require('../lib/personal-palette.cjs');

const roles = ':root { ' + Object.entries(PERSONAL_PALETTE).map(([role, value]) => '--stage-' + role + ': ' + value).join('; ') + '; }';
const graphic = (body, options = {}) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" data-stage-theme="' + (options.theme || 'stage') + '" ' + (options.attributes || '') + '>\n<style>' + (options.roles || roles) + '</style>\n' + body + '\n</svg>';
const parse = value => validatePersonalSvg(Buffer.from(value), 'fixture.svg');

test('fixed SVG contract supports inherited roles, approved fonts and mixed-path relation strokes', () => {
  const source = graphic(`<title>관계</title><desc>함께 읽는 자료</desc>
<rect width="100" height="100" fill="var(--stage-panel)"/>
<g font-family="Arial, 'Malgun Gothic'" fill="var(--stage-ink)"><text x="10" y="30" font-size="8">관계&#x2194;</text></g>
<g fill="none" stroke="var(--stage-link)" stroke-width="2"><path d="M25 40c4 8 6 12 8 12s4 0 8-2q4 0 12 4t10 1a5 4 0 0 0 6 4H90"/><circle cx="85" cy="80" r="3" fill="var(--stage-link)"/></g>`);
  assert.doesNotThrow(() => parse(source));
  assert.doesNotThrow(() => parse(graphic('<line x1="1" x2="10" stroke="var(--stage-rule)"/>', { roles: ':root { --stage-rule:#353535 }' })));
});

test('paint restrictions reject literals, implicit defaults, unbound or overridden variables and hidden paint paths', () => {
  for (const [source, reason] of [
    [graphic('<rect width="1" height="1" fill="#1b1b1b"/>'), /fixture\.svg:3:.*paint/],
    [graphic('<path d="M0 0H2V2Z"/>'), /기본 검정 fill/],
    [graphic('<path d="M0 0H2V2Z" fill="var(--stage-panel, white)"/>'), /paint/],
    [graphic('<g fill="var(--stage-missing)"><path d="M0 0H2V2Z"/></g>'), /paint/],
    [graphic('<rect width="1" height="1" fill="none" style="fill:white"/>'), /속성입니다: style/],
    [graphic('<rect width="1" height="1" fill="none"/>', { roles: roles.replace('#f6f6f4', '#ffffff') }), /고정된 --stage/],
    [graphic('<rect width="1" height="1" fill="none"/>', { roles: roles.replace('#f6f6f4', '\u00a0#f6f6f4') }), /고정된 --stage/],
    [graphic('<rect width="1" height="1" fill="\u00a0var(--stage-ink)"/>'), /paint/],
    [graphic('<g/>', { roles: roles + ' @media(prefers-color-scheme:light){:root{--stage-panel:white}}' }), /:root 팔레트 변수/],
    [graphic('<g/>', { theme: 'adaptive' }), /data-stage-theme/],
    [graphic('<defs><linearGradient id="a"/></defs><rect width="100" height="100" fill="url(#a)"/>'), /요소입니다: defs/],
    [graphic('<image href="light.png" width="100" height="100"/>'), /요소입니다: image/],
    [graphic('<g><svg viewBox="0 0 10 10"/></g>'), /SVG 중첩/],
    [graphic('<title fill="white">설명</title>'), /속성입니다: fill/],
    [graphic('<g fill="none" fill="white"/>'), /중복 SVG 속성/],
    ['<?xml-stylesheet href="./light.css"?>' + graphic('<g/>'), /XML 구문/],
    ['<!DOCTYPE svg [<!ENTITY panel "white">]>' + graphic('<g fill="&panel;"/>'), /XML 구문/]
  ]) assert.throws(() => parse(source), reason);
});

test('bright marks stay small even when authored with legal role colors', () => {
  const fill = 'fill="var(--stage-ink)"';
  const stroke = 'fill="none" stroke="var(--stage-link)"';
  const marks = Array.from({ length: 8 }, (_, index) => '<rect x="' + (index * 10) + '" width="20" height="10" ' + fill + '/>').join('');
  const strokes = Array.from({ length: 15 }, (_, y) => '<path d="M1 ' + (y * 5) + ' H99" ' + stroke + ' stroke-width="4"/>').join('');
  for (const [source, reason] of [
    [graphic('<rect width="100" height="99" ' + fill + '/>'), /밝은 채우기/],
    [graphic('<path d="M0 0H100V100H0Z" ' + fill + '/>'), /밝은 path/],
    [graphic('<polygon points="0 0 100 0 100 100 0 100" ' + fill + '/>'), /밝은 path/],
    [graphic(marks), /전체 12%/],
    [graphic('<path d="M50 0v100" ' + stroke + ' stroke-width="25"/>'), /밝은 stroke/],
    [graphic(strokes), /밝은 stroke/],
    [graphic('<circle cx="50" cy="50" r="4" transform="scale(15)" ' + fill + '/>'), /속성입니다: transform/],
    [graphic('<circle cx="50" cy="50" r="4" ' + fill + '/>', { attributes: 'width="100" height="10" preserveAspectRatio="xMidYMid slice"' }), /preserveAspectRatio/],
    [graphic('<circle cx="50" cy="50" r="4" ' + fill + '/>', { attributes: 'width="100" height="10"' }), /width·height/],
    [graphic('<text font-size="25" ' + fill + '>문자가 과도하게 많이 모이는 화면입니다</text>'), /밝은 SVG 글자/],
    [graphic('<text font-size="20" ' + fill + '>████</text>'), /블록 글리프/],
    [graphic('<text ' + fill + '>🎨</text>'), /색상 이모지/],
    [graphic('<text ' + fill + '>&#x1F3A8;</text>'), /색상 이모지/],
    [graphic('<text ' + fill + '>☎️</text>'), /색상 이모지/],
    [graphic('<text font-family="Apple Color Emoji" ' + fill + '>기록</text>'), /font-family/]
  ]) assert.throws(() => parse(source), reason);
});
