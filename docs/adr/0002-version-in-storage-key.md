# The storage key carries the schema version

State lives under the shared key `herdr-buddy.state.v1`, and the stored value has no `schemaVersion` field. An incompatible future schema gets a new key (`herdr-buddy.state.v2`), and that build migrates by reading the `.v1` key when `.v2` is absent. An older build therefore never sees a newer schema and can't overwrite it, so no future-schema guard is needed. The cost is that downgrading shows the last v1 save, not the newer progress, which is acceptable for a desk pet.
