/** Route for a resource link; a review link (`reviewId`) also scrolls to that review. */
export const resourceRoute = (t: { id: number; reviewId?: number }) =>
  ({
    pathname: '/resource/[id]',
    params: { id: t.id, ...(t.reviewId && { review: t.reviewId }) },
  }) as const;
