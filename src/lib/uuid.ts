// Matches ems-backend's own IsUuidLike validator (apps/ems-api/src/common/is-uuid-like.ts):
// a well-formed uuid shape, any version -- not class-validator's stricter
// @IsUUID() which rejects the app's own hand-assigned seed ids.
export const IS_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
