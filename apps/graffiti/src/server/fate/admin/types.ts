import documentTypes from './documents/types';
import tagTypes from './tags/tag-types';
import teamTypes from './teams/types';
import userTypes from './users/types';

export * from './documents/types';
export * from './teams/types';
export * from './result';
export * from './tags/tag-types';
export * from './users/types';

export default [...documentTypes, ...teamTypes, ...tagTypes, ...userTypes];
