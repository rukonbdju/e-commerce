import { SetMetadata } from '@nestjs/common';

export const RAW_RESPONSE_KEY = 'rawResponse';

/** Sends the handler's result without the success envelope. */
export const RawResponse = () => SetMetadata(RAW_RESPONSE_KEY, true);
