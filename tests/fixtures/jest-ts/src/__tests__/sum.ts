import { describe, expect, it } from '@jest/globals';
import { sum } from '../sum';

describe('sum', () => {
  it('returns the total of both numbers', () => {
    expect(sum(1, 2)).toBe(3);
  });
});
