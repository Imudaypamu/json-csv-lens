'use strict';
const { describe, test, run, assert } = require('./harness');
const L = require('../lib/lens-core');

describe('JSON parser', () => {
  test('matches JSON.parse on normal documents', () => {
    const docs = ['{"a":[1,2,{"b":null}],"c":"x\\n\\u00e9\\"","d":-1.5e3,"e":true,"f":false}', '[]', '{}', '"str"', '0', ' \n[ 1 , 2 ]\n '];
    docs.forEach((d) => assert.deepStrictEqual(L.parseJson(d), JSON.parse(d), d));
  });
  test('keeps big integers exact', () => {
    const v = L.parseJson('{"id": 1314564158231363611, "small": 42, "f": 1.5}');
    assert.ok(L.isBig(v.id));
    assert.strictEqual(v.id.raw, '1314564158231363611');
    assert.strictEqual(v.small, 42);
    assert.strictEqual(L.pretty(v, 0), '{"id":1314564158231363611,"small":42,"f":1.5}');
  });
  test('reports line and column of errors', () => {
    const cases = [['{\n  "a": 1,\n  "b": }', 3, 8], ['[1, 2', 1, 6], ['{"a" 1}', 1, 6], ['{"a": tru}', 1, 7], ['{"a":1} x', 1, 9], ['{"a":"\u0001"}', 1, 7]];
    cases.forEach(([doc, line, col]) => {
      try { L.parseJson(doc); assert.fail('should throw: ' + doc); } catch (e) { assert.ok(e instanceof L.JsonSyntaxError, e.message); assert.deepStrictEqual([e.line, e.col], [line, col], doc + ' -> ' + e.message); }
    });
  });
  test('strips anti-XSSI prefixes and BOM', () => {
    assert.deepStrictEqual(L.stripXssi(")]}',\n{\"a\":1}"), { text: '{"a":1}', prefix: ")]}'," });
    assert.strictEqual(L.stripXssi('while(1);[1]').text, '[1]');
    assert.deepStrictEqual(L.parseJson('﻿{"a":1}'), { a: 1 });
  });
  test('JSON Lines with bad lines', () => {
    const r = L.parseJsonLines('{"a":1}\n\n{"a":2}\n{bad}\n');
    assert.strictEqual(r.rows.length, 2);
    assert.strictEqual(r.bad[0].line, 4);
  });
});

describe('sniffing', () => {
  test('content type, extension and content', () => {
    assert.strictEqual(L.sniff('{"a":1}', 'application/json; charset=utf-8', 'https://x/api'), 'json');
    assert.strictEqual(L.sniff('{"a":1}', 'application/vnd.api+json', ''), 'json');
    assert.strictEqual(L.sniff('{"a":1}\n{"a":2}\n', 'text/plain', 'https://x/data'), 'jsonl');
    assert.strictEqual(L.sniff('{"a":1}', 'application/x-ndjson', ''), 'jsonl');
    assert.strictEqual(L.sniff('a,b\n1,2\n3,4', 'text/plain', 'https://raw.example.com/f.csv'), 'csv');
    assert.strictEqual(L.sniff('id\tname\n1\tx\n2\ty\n', 'text/plain', 'https://x/export'), 'csv');
    assert.strictEqual(L.sniff('[{"a":1},\n{"a":2}]', 'text/plain', ''), 'json');
    assert.strictEqual(L.sniff(")]}'\n{\"a\":1}", 'application/json', ''), 'json');
    assert.strictEqual(L.sniff('hello world', 'text/plain', 'https://x/readme'), null);
    assert.strictEqual(L.sniff('42', 'application/json', ''), 'json');
  });
});

describe('CSV', () => {
  test('quoted fields, embedded newlines, duplicate headers, types', () => {
    const t = L.csvTable('id,name,name,amount,ok\n1,"Smith, J",x,2.50,true\n2,"multi\nline",,,FALSE\n3,short');
    assert.deepStrictEqual(t.columns, ['id', 'name', 'name_2', 'amount', 'ok']);
    assert.deepStrictEqual(t.rows[0], { id: 1, name: 'Smith, J', name_2: 'x', amount: 2.5, ok: true });
    assert.strictEqual(t.rows[1].name, 'multi\nline');
    assert.strictEqual(t.rows[1].ok, false);
    assert.strictEqual(t.ragged, 1);
    assert.strictEqual(L.csvTable('a;b\n"x;y";2').rows[0].a, 'x;y');
    assert.strictEqual(L.csvTable('code\n00123').rows[0].code, '00123');
  });
});

describe('paths and queries', () => {
  const data = L.parseJson('{"data":[{"id":1,"user":{"name":"a","tags":["x"]}},{"id":2,"user":{"name":"b"}},{"id":3,"weird key":true}],"meta":{"name":"m"}}');
  test('formats paths in five styles', () => {
    const p = ['data', 0, 'weird key'];
    assert.strictEqual(L.formatPath(p), "$.data[0]['weird key']");
    assert.strictEqual(L.formatPath(p, 'js'), 'data.data[0]["weird key"]');
    assert.strictEqual(L.formatPath(p, 'python'), 'data["data"][0]["weird key"]');
    assert.strictEqual(L.formatPath(p, 'jq'), '.data[0]["weird key"]');
    assert.strictEqual(L.formatPath(['data', 0, 'user', 'name'], 'spark'), 'data.user.name');
    assert.strictEqual(L.formatPath([], 'jq'), '.');
    assert.strictEqual(L.formatPath([0, 'a'], 'jq'), '.[0].a');
  });
  test('JSONPath-lite', () => {
    const vals = (q) => L.query(data, q).map((r) => r.value);
    assert.deepStrictEqual(vals('$.data[*].id'), [1, 2, 3]);
    assert.deepStrictEqual(vals('data[-1].id'), [3]);
    assert.deepStrictEqual(vals('$..name'), ['a', 'b', 'm']);
    assert.deepStrictEqual(vals('$.data[0:2].user.name'), ['a', 'b']);
    assert.deepStrictEqual(vals("$.data[2]['weird key']"), [true]);
    assert.deepStrictEqual(vals('$.meta.*'), ['m']);
    assert.deepStrictEqual(L.query(data, '$..tags[0]')[0].path, ['data', 0, 'user', 'tags', 0]);
    assert.throws(() => L.query(data, '$.data[0'), /Missing \]/);
  });
  test('search keys and values', () => {
    assert.deepStrictEqual(L.search(data, 'weird'), [['data', 2, 'weird key']]);
    assert.strictEqual(L.search(data, 'name').length, 3);
    assert.deepStrictEqual(L.search(data, 'b'), [['data', 1, 'user', 'name']]);
  });
});

describe('tables and stats', () => {
  test('finds the table inside an API envelope and flattens', () => {
    const data = { meta: { page: 1 }, results: [{ id: 1, a: { b: { c: 1 } }, l: [1] }, { id: 2, x: 'y' }] };
    const ft = L.findTable(data);
    assert.deepStrictEqual(ft.path, ['results']);
    const t = L.toTable(ft.rows);
    assert.deepStrictEqual(t.columns, ['id', 'a.b.c', 'l', 'x']);
  });
  test('column stats', () => {
    const rows = [{ v: 1 }, { v: 5 }, { v: null }, { v: 5 }, { v: 'x' }];
    const s = L.columnStats(rows, 'v');
    assert.deepStrictEqual([s.nulls, s.distinct, s.type, s.mixed, s.min, s.max, s.mean], [1, 3, 'number', true, 1, 5, 11 / 3]);
    assert.deepStrictEqual(s.top[0], { value: '5', count: 2 });
    const sk = L.columnStats([{ k: 'b' }, { k: 'a' }], 'k');
    assert.deepStrictEqual([sk.unique, sk.min, sk.max], [true, 'a', 'b']);
  });
  test('document stats and CSV export', () => {
    const st = L.stats(L.parseJson('{"a":[{"b":1},{"b":12345678901234567890}]}'));
    assert.deepStrictEqual([st.nodes, st.depth, st.arrays, st.objects, st.bigNumbers], [6, 3, 1, 3, 1]);
    assert.strictEqual(L.csvOf(['a', 'b'], [{ a: 'x,y', b: { c: 1 } }, { a: null }]), 'a,b\n"x,y","{""c"":1}"\n,');
  });
});

run();
