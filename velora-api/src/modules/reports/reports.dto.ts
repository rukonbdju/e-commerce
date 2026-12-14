import { MayOmit, QueryDay } from '../../common/dto/field-decorators';

/** The days in Dhaka on which the orders were placed, both included. */
export class ReportQueryDto {
  @MayOmit()
  @QueryDay()
  from?: string;

  @MayOmit()
  @QueryDay()
  to?: string;
}
