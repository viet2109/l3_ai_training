/**
 * Mini JSON Schema validator (đủ dùng cho lab, không cần thư viện ngoài).
 * Hỗ trợ: type, enum, const, pattern, minLength, maxLength, minimum, maximum,
 * required, properties, additionalProperties, items, minItems, maxItems.
 * Trả về MẢNG LỖI CỤ THỂ (đường dẫn + lý do) để đưa lại cho model sửa, không chỉ "sai".
 */
export function validateSchema(schema, value, path = '$') {
  const errors = [];
  check(schema, value, path, errors);
  return errors;
}

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);

function typeMatches(expected, v) {
  const t = typeOf(v);
  if (expected === 'number') return t === 'number' || t === 'integer';
  return t === expected;
}

function check(s, v, path, errors) {
  if (!s || typeof s !== 'object') return;

  if (s.type) {
    const types = Array.isArray(s.type) ? s.type : [s.type];
    if (!types.some((t) => typeMatches(t, v))) {
      errors.push(`${path}: phải có kiểu ${types.join(' | ')}, đang là ${typeOf(v)}`);
      return; // sai kiểu thì không kiểm tra sâu hơn
    }
  }
  if (s.const !== undefined && v !== s.const) errors.push(`${path}: phải bằng ${JSON.stringify(s.const)}`);
  if (s.enum && !s.enum.includes(v)) errors.push(`${path}: phải là một trong ${JSON.stringify(s.enum)}, đang là ${JSON.stringify(v)}`);

  if (typeof v === 'string') {
    if (s.minLength !== undefined && v.trim().length < s.minLength) errors.push(`${path}: cần ít nhất ${s.minLength} ký tự`);
    if (s.maxLength !== undefined && v.length > s.maxLength) errors.push(`${path}: tối đa ${s.maxLength} ký tự`);
    if (s.pattern && !new RegExp(s.pattern, 'u').test(v)) errors.push(`${path}: "${v}" không khớp mẫu ${s.pattern}`);
  }
  if (typeof v === 'number') {
    if (s.minimum !== undefined && v < s.minimum) errors.push(`${path}: phải ≥ ${s.minimum}`);
    if (s.maximum !== undefined && v > s.maximum) errors.push(`${path}: phải ≤ ${s.maximum}`);
  }
  if (Array.isArray(v)) {
    if (s.minItems !== undefined && v.length < s.minItems) errors.push(`${path}: cần ít nhất ${s.minItems} phần tử`);
    if (s.maxItems !== undefined && v.length > s.maxItems) errors.push(`${path}: tối đa ${s.maxItems} phần tử, đang có ${v.length}`);
    if (s.items) v.forEach((item, i) => check(s.items, item, `${path}[${i}]`, errors));
  }
  if (typeOf(v) === 'object') {
    for (const key of s.required || []) {
      if (!(key in v)) errors.push(`${path}.${key}: thiếu trường bắt buộc`);
    }
    const props = s.properties || {};
    for (const [key, val] of Object.entries(v)) {
      if (props[key]) check(props[key], val, `${path}.${key}`, errors);
      else if (s.additionalProperties === false) errors.push(`${path}.${key}: trường không có trong schema (additionalProperties: false)`);
      else if (typeof s.additionalProperties === 'object') check(s.additionalProperties, val, `${path}.${key}`, errors);
    }
  }
}
