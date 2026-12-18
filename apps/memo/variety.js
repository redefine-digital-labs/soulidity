export function similar(a, b) {
  if (!a || !b) return false;
  let distance = 0;
  for (let i = 0; i < a.length; i++) distance += Math.abs(a[i] - b[i]);
  return distance / a.length < 17;
}
export function diverse(items) {
  const selected = [];
  const remaining = [...items];
  while (remaining.length) {
    const recent = selected.slice(-4);
    const index = remaining.findIndex(
      (t) =>
        !recent.some(
          (r) =>
            r.contract === t.contract ||
            r.creator === t.creator ||
            r.from === t.from,
        ),
    );
    if (index < 0) break;
    const [item] = remaining.splice(index, 1);
    selected.push(item);
  }
  return selected;
}
export function mix(rows) {
  const messages = rows.filter((t) => !t.kind);
  const images = diverse(rows.filter((t) => t.kind));
  if (!messages.length) return images;
  const result = [];
  for (let i = 0; i < messages.length; i++) {
    result.push(messages[i]);
    if (i % 3 === 0 && images.length) result.push(images.shift());
  }
  return result;
}
