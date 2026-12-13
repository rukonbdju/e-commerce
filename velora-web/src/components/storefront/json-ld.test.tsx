import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { JsonLd } from './json-ld';

it('cannot be closed by text inside it', () => {
  const data = { name: '</script><script>alert(1)</script>' };
  const { container } = render(<JsonLd data={data} />);
  const script = container.querySelector('script')!;
  expect(script.innerHTML).not.toContain('<');
  expect(JSON.parse(script.innerHTML)).toEqual(data);
});
