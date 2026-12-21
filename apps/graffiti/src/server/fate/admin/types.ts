import documentTypes from './documents/types';
import organisationTypes from './organisations/types';
import ruleTypes from './rules/types';
import userTypes from './users/types';

export * from './documents/types';
export * from './organisations/types';
export * from './result';
export * from './rules/types';
export * from './users/types';

export default [...documentTypes, ...organisationTypes, ...ruleTypes, ...userTypes];
