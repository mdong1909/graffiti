/** The query parameter naming the post that home shows first. */
export const POST_PARAM = "post";

export const formatPostPath = (postId: string) => `/?${POST_PARAM}=${postId}`;
