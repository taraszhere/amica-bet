package ai.amicabet.suite

import java.util.UUID

import ai.amicabet.SharedResources
import cats.effect.IO
import cats.effect.Resource
import skunk.*
import skunk.codec.all.*
import skunk.implicits.*
import weaver.GlobalRead
import weaver.IOSuite

/** Checks that the Flyway migrations created each table: insert one row, read it back. */
class FlywaySuite(global: GlobalRead) extends IOSuite:

  type Res = Resource[IO, Session[IO]]

  def sharedResource: Resource[IO, Resource[IO, Session[IO]]] =
    global.getOrFailR[SharedResources]().map(_.session)

  test("bettor: insert one row and read it back") { session =>
    val select = sql"""
      SELECT email, display_name, password_hash, balance
      FROM bettor
      WHERE id = $uuid
    """.query(text *: text *: text *: int4)

    session.use { s =>
      for
        id  <- insertBettor(s)
        row <- s.unique(select)(id)
      yield expect(row == (s"$id@example.com", "Bettor", "hash", 100))
    }
  }

  test("bet: insert one row and read it back") { session =>
    val select = sql"""
      SELECT title, description, wager, status, resolved_at
      FROM bet
      WHERE id = $uuid
    """.query(text *: text.opt *: int4 *: text *: timestamptz.opt)

    session.use { s =>
      for
        id  <- insertBet(s)
        row <- s.unique(select)(id)
      yield expect(row == ("Rain tomorrow", Some("Chicago, any time of day"), 10, "pending", None))
    }
  }

  test("friend_request: insert one row and read it back") { session =>
    val insert = sql"""
      INSERT INTO friend_request (sender_id, receiver_id, status)
      VALUES ($uuid, $uuid, 'pending')
    """.command

    val select = sql"""
      SELECT status
      FROM friend_request
      WHERE sender_id = $uuid AND receiver_id = $uuid
    """.query(text)

    session.use { s =>
      for
        sender   <- insertBettor(s)
        receiver <- insertBettor(s)
        _        <- s.execute(insert)((sender, receiver))
        status   <- s.unique(select)((sender, receiver))
      yield expect(status == "pending")
    }
  }

  test("creator: insert one row and read it back") { session =>
    val insert = sql"""
      INSERT INTO creator (bettor_id, bet_id)
      VALUES ($uuid, $uuid)
    """.command

    val select = sql"""
      SELECT bettor_id
      FROM creator
      WHERE bet_id = $uuid
    """.query(uuid)

    session.use { s =>
      for
        bettor <- insertBettor(s)
        bet    <- insertBet(s)
        _      <- s.execute(insert)((bettor, bet))
        found  <- s.unique(select)(bet)
      yield expect(found == bettor)
    }
  }

  test("opponent: insert one row and read it back") { session =>
    val insert = sql"""
      INSERT INTO opponent (bettor_id, bet_id)
      VALUES ($uuid, $uuid)
    """.command

    val select = sql"""
      SELECT bettor_id
      FROM opponent
      WHERE bet_id = $uuid
    """.query(uuid)

    session.use { s =>
      for
        bettor <- insertBettor(s)
        bet    <- insertBet(s)
        _      <- s.execute(insert)((bettor, bet))
        found  <- s.unique(select)(bet)
      yield expect(found == bettor)
    }
  }

  test("vote: insert one row and read it back") { session =>
    val insert = sql"""
      INSERT INTO vote (bettor_id, bet_id, chosen_winner_id)
      VALUES ($uuid, $uuid, $uuid)
    """.command

    val select = sql"""
      SELECT chosen_winner_id
      FROM vote
      WHERE bettor_id = $uuid AND bet_id = $uuid
    """.query(uuid)

    session.use { s =>
      for
        voter  <- insertBettor(s)
        winner <- insertBettor(s)
        bet    <- insertBet(s)
        _      <- s.execute(insert)((voter, bet, winner))
        chosen <- s.unique(select)((voter, bet))
      yield expect(chosen == winner)
    }
  }

  test("token_transaction: insert one row and read it back") { session =>
    val insert = sql"""
      INSERT INTO token_transaction (bettor_id, bet_id, amount, reason)
      VALUES ($uuid, $uuid, -10, 'wager')
    """.command

    val select = sql"""
      SELECT amount, reason
      FROM token_transaction
      WHERE bettor_id = $uuid AND bet_id = $uuid
    """.query(int4 *: text)

    session.use { s =>
      for
        bettor <- insertBettor(s)
        bet    <- insertBet(s)
        _      <- s.execute(insert)((bettor, bet))
        row    <- s.unique(select)((bettor, bet))
      yield expect(row == (-10, "wager"))
    }
  }

  private val insertBettorCommand = sql"""
    INSERT INTO bettor (id, email, display_name, password_hash)
    VALUES ($uuid, $text, 'Bettor', 'hash')
  """.command

  private val insertBetCommand = sql"""
    INSERT INTO bet (id, title, description, wager, status)
    VALUES ($uuid, 'Rain tomorrow', 'Chicago, any time of day', 10, 'pending')
  """.command

  /** Inserts a bettor with a fresh id and the default balance. Returns the id. */
  private def insertBettor(s: Session[IO]): IO[UUID] =
    val id = UUID.randomUUID()
    s.execute(insertBettorCommand)((id, s"$id@example.com")).as(id)

  /** Inserts a pending bet with a fresh id. Returns the id. */
  private def insertBet(s: Session[IO]): IO[UUID] =
    val id = UUID.randomUUID()
    s.execute(insertBetCommand)(id).as(id)
