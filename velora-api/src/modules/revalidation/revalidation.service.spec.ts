import { ConfigService } from '@nestjs/config';
import { createTagSender } from './revalidation.service';

describe('createTagSender', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');
  const config = new ConfigService({
    NEXT_REVALIDATE_URL: 'https://shop.test/api/revalidate',
    NEXT_REVALIDATE_SECRET: 'web-secret',
  });

  beforeEach(() => fetchMock.mockReset());
  afterAll(() => fetchMock.mockRestore());

  it('posts the tags with the secret', async () => {
    fetchMock.mockResolvedValue(new Response('{}'));
    await createTagSender(config)(['home']);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://shop.test/api/revalidate',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Revalidate-Secret': 'web-secret' },
        body: '{"tags":["home"]}',
      }),
    );
  });

  it('fails when the storefront refuses', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 401 }));
    await expect(createTagSender(config)(['home'])).rejects.toThrow('401');
  });

  it('fails without a URL', async () => {
    await expect(createTagSender(new ConfigService({}))(['home'])).rejects.toThrow(
      'NEXT_REVALIDATE_URL',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
