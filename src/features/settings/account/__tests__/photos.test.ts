import { sendPhotos } from '../photos';

const file = { uri: 'file:///a.jpg', blob: new Blob(['x']), name: 'a.jpg' };

test('photos go avatar first; a failed banner leaves only the banner to do', async () => {
  const calls: string[] = [];
  const api = {
    uploadAvatar: jest.fn(async () => {
      calls.push('uploadAvatar');
      return { urls: {}, cropX: 1, cropY: 2 };
    }),
    setAvatarCrop: jest.fn(),
    uploadBanner: jest.fn(async () => {
      calls.push('uploadBanner');
      throw new Error('too big');
    }),
    setBannerPosition: jest.fn(),
    removeBanner: jest.fn(),
  };
  const sent: string[] = [];
  await expect(
    sendPhotos(
      {
        avatar: { uri: file.uri, crop: { x: 1, y: 2 }, pos: { left: '50%', top: '0%' }, file },
        banner: { url: file.uri, positionY: 30, file },
      },
      api as never,
      { start: () => {}, sent: (k) => sent.push(k) },
    ),
  ).rejects.toThrow('too big');
  expect(calls).toEqual(['uploadAvatar', 'uploadBanner']);
  expect(api.uploadAvatar).toHaveBeenCalledWith(file.blob, 'a.jpg', { cropX: 1, cropY: 2 });
  expect(sent).toEqual(['avatar']);
});

test('a re-crop and a removal use the no-upload calls', async () => {
  const api = {
    uploadAvatar: jest.fn(),
    setAvatarCrop: jest.fn(async () => ({ urls: {}, cropX: 3, cropY: 4 })),
    uploadBanner: jest.fn(),
    setBannerPosition: jest.fn(),
    removeBanner: jest.fn(async () => {}),
  };
  await sendPhotos(
    {
      avatar: { uri: 'https://x/o.jpg', crop: { x: 3, y: 4 }, pos: { left: '0%', top: '50%' } },
      banner: { remove: true },
    },
    api as never,
    { start: () => {}, sent: () => {} },
  );
  expect(api.setAvatarCrop).toHaveBeenCalledWith(3, 4);
  expect(api.removeBanner).toHaveBeenCalled();
  expect(api.uploadAvatar).not.toHaveBeenCalled();
});
