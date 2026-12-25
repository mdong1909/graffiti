export const PEOPLE_PATH = "/people";

export const formatPersonPath = (userId: number | string) => `${PEOPLE_PATH}/${userId}`;
