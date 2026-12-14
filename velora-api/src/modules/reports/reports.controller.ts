import { Readable } from 'node:stream';
import { Controller, Get, Header, Query, StreamableFile } from '@nestjs/common';
import { AdminOnly } from '../../common/decorators/admin-only.decorator';
import { RawResponse } from '../../common/decorators/raw-response.decorator';
import { ReportQueryDto } from './reports.dto';
import { ReportsService } from './reports.service';

@Controller('admin')
@AdminOnly()
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('dashboard/overview')
  overview() {
    return this.reports.overview();
  }

  @Get('reports/sales')
  sales(@Query() query: ReportQueryDto) {
    return this.reports.sales(query);
  }

  @Get('reports/export')
  @RawResponse()
  @Header('Cache-Control', 'no-store')
  export(@Query() query: ReportQueryDto): StreamableFile {
    const name = ['orders', query.from, query.to].filter(Boolean).join('_');
    return new StreamableFile(Readable.from(this.reports.exportOrders(query)), {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="${name}.csv"`,
    });
  }
}
