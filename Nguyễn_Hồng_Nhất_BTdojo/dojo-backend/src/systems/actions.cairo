use dojo_starter::models::*;

// Interface for the Minesweeper game
#[starknet::interface]
pub trait IActions<T> {
    fn start_game(ref self: T, width: u32, height: u32, mines: u32);
    fn submit_result(ref self: T, time_secs: u32, win: bool);
}

// dojo decorator
#[dojo::contract]
pub mod actions {
    use super::IActions;
    use starknet::{ContractAddress, get_caller_address};
    use dojo_starter::models::{PlayerMinesweeper, MinesweeperSession};

    use dojo::model::ModelStorage;
    use dojo::event::EventStorage;

    const MIN_W: u32 = 6_u32;
    const MIN_H: u32 = 6_u32;
    const MAX_W: u32 = 24_u32;
    const MAX_H: u32 = 24_u32;

    #[derive(Copy, Drop, Serde)]
    #[dojo::event]
    pub struct GameStarted {
        #[key]
        pub player: ContractAddress,
        pub width: u32,
        pub height: u32,
        pub mines: u32,
    }

    #[derive(Copy, Drop, Serde)]
    #[dojo::event]
    pub struct ResultSubmitted {
        #[key]
        pub player: ContractAddress,
        pub time_secs: u32,
        pub best_time: u32,
        pub win: bool,
    }

    #[abi(embed_v0)]
    impl ActionsImpl of IActions<ContractState> {
        fn start_game(ref self: ContractState, mut width: u32, mut height: u32, mut mines: u32) {
            let mut world = self.world_default();
            let player = get_caller_address();

            if width < MIN_W { width = MIN_W; }
            if height < MIN_H { height = MIN_H; }
            if width > MAX_W { width = MAX_W; }
            if height > MAX_H { height = MAX_H; }
            // Clamp mines between 1 and width*height-1
            let max_mines = width * height - 1_u32;
            if mines == 0_u32 { mines = 1_u32; }
            if mines > max_mines { mines = max_mines; }

            let session = MinesweeperSession { player, width, height, mines, active: true };
            world.write_model(@session);

            let stats: PlayerMinesweeper = world.read_model(player);
            if stats.player != player {
                let init = PlayerMinesweeper { player, last_time: 0_u32, best_time: 0_u32, last_result: false };
                world.write_model(@init);
            }

            world.emit_event(@GameStarted { player, width, height, mines });
        }

        fn submit_result(ref self: ContractState, time_secs: u32, win: bool) {
            let mut world = self.world_default();
            let player = get_caller_address();

            let mut session: MinesweeperSession = world.read_model(player);
            if !session.active { return; }
            session.active = false;
            world.write_model(@session);

            let mut stats: PlayerMinesweeper = world.read_model(player);
            if stats.player != player {
                stats = PlayerMinesweeper { player, last_time: time_secs, best_time: if win { time_secs } else { 0_u32 }, last_result: win };
            } else {
                stats.last_time = time_secs;
                stats.last_result = win;
                if win {
                    if stats.best_time == 0_u32 || time_secs < stats.best_time { stats.best_time = time_secs; }
                }
            }
            world.write_model(@stats);

            world.emit_event(@ResultSubmitted { player, time_secs, best_time: stats.best_time, win });
        }
    }

    #[generate_trait]
    impl InternalImpl of InternalTrait {
        /// Use the default namespace "dojo_starter".
        fn world_default(self: @ContractState) -> dojo::world::WorldStorage {
            self.world(@"dojo_starter")
        }
    }
}
