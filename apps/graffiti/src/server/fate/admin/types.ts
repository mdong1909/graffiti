import documentTypes from './documents/types';
import organisationTypes from './organisations/types';
import tagTypes from './tags/tag-types';
import userTypes from './users/types';

export * from './documents/types';
export * from './organisations/types';
export * from './result';
export * from './tags/tag-types';
export * from './users/types';

export default [...documentTypes, ...organisationTypes, ...tagTypes, ...userTypes];
