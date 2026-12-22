import documentTypes from './documents/types';
import teamTypes from './teams/types';
import userTypes from './users/types';

export * from './documents/types';
export * from './teams/types';
export * from './result';
export * from './users/types';

export default [...documentTypes, ...teamTypes, ...userTypes];
