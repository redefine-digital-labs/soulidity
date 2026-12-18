module memo_sui::bookmarks;

use sui::clock::Clock;
use sui::table::{Self, Table};

const EInvalidReference: u64 = 0;
const EAlreadySaved: u64 = 1;
const EWrongOwner: u64 = 2;

public struct Reference has copy, drop, store {
    owner: address,
    chain: vector<u8>,
    tx_hash: vector<u8>,
    post_id: vector<u8>,
}

public struct Registry has key {
    id: UID,
    entries: Table<Reference, ID>,
}

// No store ability or public transfer. Only this module creates and destroys bookmarks.
public struct Bookmark has key {
    id: UID,
    source: Reference,
    saved_ms: u64,
}

fun init(ctx: &mut TxContext) {
    transfer::share_object(Registry { id: object::new(ctx), entries: table::new(ctx) });
}

public fun save(
    registry: &mut Registry, chain: vector<u8>, tx_hash: vector<u8>,
    post_id: vector<u8>, clock: &Clock, ctx: &mut TxContext,
) {
    assert!(chain.length() > 0 && chain.length() <= 32 &&
        tx_hash.length() > 0 && tx_hash.length() <= 128 &&
        post_id.length() > 0 && post_id.length() <= 200, EInvalidReference);
    let owner = ctx.sender();
    let source = Reference { owner, chain, tx_hash, post_id };
    assert!(!registry.entries.contains(source), EAlreadySaved);
    let item = Bookmark { id: object::new(ctx), source, saved_ms: clock.timestamp_ms() };
    registry.entries.add(source, object::id(&item));
    transfer::transfer(item, owner);
}

public fun remove(registry: &mut Registry, item: Bookmark, ctx: &TxContext) {
    let Bookmark { id, source, saved_ms: _ } = item;
    assert!(source.owner == ctx.sender(), EWrongOwner);
    let _ = registry.entries.remove(source);
    id.delete();
}

#[test_only]
public fun setup(ctx: &mut TxContext) { init(ctx) }
