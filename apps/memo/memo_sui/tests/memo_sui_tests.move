#[test_only]
module memo_sui::tests;

use memo_sui::bookmarks::{Self, Bookmark, Registry};
use sui::test_scenario as ts;
use sui::clock;

fun run(duplicate: bool, other: bool, invalid: bool) {
    let alice = @0xA;
    let mut s = ts::begin(alice);
    bookmarks::setup(s.ctx());
    s.next_tx(alice);
    let mut r = s.take_shared<Registry>();
    let clock = clock::create_for_testing(s.ctx());
    let name = if (invalid) b"" else b"Ethereum";
    bookmarks::save(&mut r, name, b"hash", b"post:0", &clock, s.ctx());
    if (duplicate) bookmarks::save(&mut r, name, b"hash", b"post:0", &clock, s.ctx());
    s.next_tx(if (other) @0xB else alice);
    let item = s.take_from_address<Bookmark>(alice);
    bookmarks::remove(&mut r, item, s.ctx());
    bookmarks::save(&mut r, name, b"hash", b"post:0", &clock, s.ctx());
    clock::destroy_for_testing(clock);
    ts::return_shared(r);
    s.end();
}

#[test]
fun save_remove_resave() { run(false,false,false) }
#[test, expected_failure(abort_code = 1, location = memo_sui::bookmarks)]
fun duplicate() { run(true,false,false) }
#[test, expected_failure(abort_code = 2, location = memo_sui::bookmarks)]
fun wrong_owner() { run(false,true,false) }
#[test, expected_failure(abort_code = 0, location = memo_sui::bookmarks)]
fun invalid() { run(false,false,true) }
