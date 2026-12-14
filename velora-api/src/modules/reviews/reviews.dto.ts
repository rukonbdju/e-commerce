import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { IsPlainText, MayOmit } from '../../common/dto/field-decorators';
import { PageQueryDto } from '../../common/pagination';
import { REVIEW_STATUSES, type ReviewStatus } from '../../database/models/review.model';

export class CreateReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsPlainText(120)
  title?: string | null;

  @IsPlainText(2000)
  comment!: string;
}

export class AdminReviewQueryDto extends PageQueryDto {
  @MayOmit()
  @IsIn(REVIEW_STATUSES)
  status?: ReviewStatus;
}

export class ModerateReviewDto {
  @IsIn(['APPROVED', 'REJECTED'])
  status!: 'APPROVED' | 'REJECTED';
}
