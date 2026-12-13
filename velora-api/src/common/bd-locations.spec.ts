import { BD_DIVISIONS, isBdDistrict } from './bd-locations';

describe('Bangladesh locations', () => {
  it('has 8 divisions and 64 different districts', () => {
    expect(BD_DIVISIONS).toHaveLength(8);
    expect(new Set(BD_DIVISIONS.flatMap(({ districts }) => districts)).size).toBe(64);
  });

  it('knows which division a district is in', () => {
    expect(isBdDistrict('Dhaka', 'Gazipur')).toBe(true);
    expect(isBdDistrict('Sylhet', 'Gazipur')).toBe(false);
    expect(isBdDistrict('Dhaka', 'Savar')).toBe(false); // an area, not a district
  });
});
