'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Football = require('../site/football.js');

const pitch = () => new Football(240,108);
function run(game, seconds, x = 0, y = 0) {
  for (let i = 0; i < Math.round(seconds * 120); i++) game.step(1/120,x,y);
}

test('moving diagonally is not faster, and the ball moves with the player', () => {
  const game = pitch();
  const {x,y} = game.player;
  run(game,.5,1,-1);
  assert.ok(Math.abs(Math.hypot(game.player.x - x,game.player.y - y) - 21) < .01);
  assert.ok(game.ball.x > game.player.x && game.ball.y < game.player.y);
});

test('one shot, one goal, then a fresh kickoff with the score intact', () => {
  const game = pitch();
  assert.ok(game.shoot());
  assert.equal(game.shoot(),false);
  run(game,.25);
  assert.equal(game.score,0);
  run(game,.5);
  assert.equal(game.score,1);
  assert.ok(game.celebration > 0);
  assert.equal(game.shoot(),false);
  run(game,1.5);
  assert.equal(game.score,1);
  assert.equal(game.ball.held,true);
  assert.equal(game.player.y,88);
  game.shoot(-game.ball.x,Football.line - game.ball.y);
  run(game,1);
  assert.equal(game.score,2);
  game.reset();
  assert.equal(game.score,2);
  assert.equal(game.celebration,0);
});

test('a ball clipping the post rebounds, and can be recovered', () => {
  const game = pitch();
  game.shoot(.03,-1);
  run(game,.75);
  assert.equal(game.score,0);
  assert.ok(game.ball.vy > 0);
  run(game,2);
  assert.ok(!game.ball.held);
  run(game,.6,0,-1);
  assert.ok(game.ball.held);
});

test('the full ball must cross the goal line', () => {
  const game = pitch();
  Object.assign(game.ball,{x:0,y:Football.line,vy:-10,held:false});
  run(game,.15);
  assert.equal(game.score,0);
  run(game,1);
  assert.ok(game.ball.y > Football.line);
});

test('neither player nor ball disappears on a narrow screen or behind the menu', () => {
  const game = pitch();
  run(game,4,-1,1);
  game.resize(74,103);
  for (const [x,y] of [[-1,-1],[1,0],[1,1],[0,1]]) {
    run(game,3,x,y);
    assert.ok(Math.abs(game.player.x) <= 28);
    assert.ok(game.player.y >= 42 && game.player.y < 103);
    assert.ok(Math.abs(game.ball.x) + Football.radius <= 37);
    assert.ok(game.ball.y + Football.radius <= 103);
  }
  game.shoot(1,0);
  run(game,.08);
  assert.ok(game.ball.vx < 0);
});
