use starknet::{ContractAddress};

// === Minesweeper ===
// Classic puzzle: reveal all non-mine cells. Contract records last and best time and last result.

#[derive(Copy, Drop, Serde, Debug)]
#[dojo::model]
pub struct PlayerMinesweeper {
    #[key]
    pub player: ContractAddress,
    pub last_time: u32,     // seconds of last completed game
    pub best_time: u32,     // best (min) time among wins
    pub last_result: bool,  // whether last game was a win
}

#[derive(Copy, Drop, Serde, Debug)]
#[dojo::model]
pub struct MinesweeperSession {
    #[key]
    pub player: ContractAddress,
    pub width: u32,
    pub height: u32,
    pub mines: u32,
    pub active: bool,
}
