import { reddit } from '@devvit/web/server';

export const createPost = async () => {
  return await reddit.submitCustomPost({
    title: 'Morning at the Wheel: shape, glaze and fire a pot',
  });
};
