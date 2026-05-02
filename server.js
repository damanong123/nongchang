const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

const users = {};

const SEED_PRICES = {
  peanut: 5,
  corn: 8,
  potato: 6,
  barley: 3
};

const CROP_PRICES = {
  peanut: 10,
  corn: 15,
  potato: 12,
  barley: 7
};

const CROP_NAMES = {
  peanut: '花生',
  corn: '玉米',
  potato: '土豆',
  barley: '大麦'
};

const GROW_TIME = 3000;

function initFarm() {
  const farm = [];
  for (let i = 0; i < 6; i++) {
    const row = [];
    for (let j = 0; j < 6; j++) {
      row.push(null);
    }
    farm.push(row);
  }
  return farm;
}

function initSeeds() {
  return {
    peanut: 10,
    corn: 10,
    potato: 10,
    barley: 10
  };
}

function initWarehouse() {
  return {
    peanut: 0,
    corn: 0,
    potato: 0,
    barley: 0
  };
}

function getCropStatus(crop) {
  if (!crop) return null;
  const now = Date.now();
  const isMature = now - crop.plantedTime >= GROW_TIME;
  return {
    type: crop.type,
    mature: isMature,
    remainingTime: isMature ? 0 : GROW_TIME - (now - crop.plantedTime)
  };
}

function getFarmWithStatus(farm) {
  const farmWithStatus = [];
  for (let i = 0; i < 6; i++) {
    const row = [];
    for (let j = 0; j < 6; j++) {
      row.push(getCropStatus(farm[i][j]));
    }
    farmWithStatus.push(row);
  }
  return farmWithStatus;
}

app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  
  if (!username || !password) {
    return res.json({ success: false, message: '用户名和密码不能为空' });
  }
  
  if (users[username]) {
    return res.json({ success: false, message: '用户名已存在' });
  }
  
  users[username] = {
    password,
    money: 100,
    farm: initFarm(),
    seeds: initSeeds(),
    warehouse: initWarehouse()
  };
  
  res.json({ success: true, message: '注册成功' });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  
  if (!users[username] || users[username].password !== password) {
    return res.json({ success: false, message: '用户名或密码错误' });
  }
  
  const userData = {
    username,
    money: users[username].money,
    farm: getFarmWithStatus(users[username].farm),
    seeds: users[username].seeds,
    warehouse: users[username].warehouse,
    seedPrices: SEED_PRICES,
    cropPrices: CROP_PRICES,
    cropNames: CROP_NAMES,
    growTime: GROW_TIME
  };
  
  res.json({ success: true, data: userData });
});

app.post('/api/plant', (req, res) => {
  const { username, row, col, seedType } = req.body;
  
  const user = users[username];
  if (!user) {
    return res.json({ success: false, message: '用户不存在' });
  }
  
  if (user.farm[row][col] !== null) {
    return res.json({ success: false, message: '该位置已有作物' });
  }
  
  if (!user.seeds[seedType] || user.seeds[seedType] <= 0) {
    return res.json({ success: false, message: '种子不足' });
  }
  
  user.seeds[seedType]--;
  user.farm[row][col] = {
    type: seedType,
    plantedTime: Date.now()
  };
  
  res.json({
    success: true,
    message: '种植成功，作物正在生长中...',
    data: {
      farm: getFarmWithStatus(user.farm),
      seeds: user.seeds
    }
  });
});

app.post('/api/harvest', (req, res) => {
  const { username, row, col } = req.body;
  
  const user = users[username];
  if (!user) {
    return res.json({ success: false, message: '用户不存在' });
  }
  
  const crop = user.farm[row][col];
  if (!crop) {
    return res.json({ success: false, message: '该位置没有作物' });
  }
  
  const cropStatus = getCropStatus(crop);
  if (!cropStatus.mature) {
    return res.json({ success: false, message: '作物还未成熟，不能收获' });
  }
  
  user.warehouse[crop.type] = (user.warehouse[crop.type] || 0) + 1;
  user.farm[row][col] = null;
  
  res.json({
    success: true,
    message: `收获了${CROP_NAMES[crop.type]}`,
    data: {
      farm: getFarmWithStatus(user.farm),
      warehouse: user.warehouse
    }
  });
});

app.post('/api/buy-seeds', (req, res) => {
  const { username, seedType, quantity } = req.body;
  
  const user = users[username];
  if (!user) {
    return res.json({ success: false, message: '用户不存在' });
  }
  
  const price = SEED_PRICES[seedType];
  const totalCost = price * quantity;
  
  if (user.money < totalCost) {
    return res.json({ success: false, message: '金币不足' });
  }
  
  user.money -= totalCost;
  user.seeds[seedType] = (user.seeds[seedType] || 0) + quantity;
  
  res.json({
    success: true,
    message: `购买了${quantity}个${CROP_NAMES[seedType]}种子`,
    data: {
      money: user.money,
      seeds: user.seeds
    }
  });
});

app.post('/api/sell-crops', (req, res) => {
  const { username, cropType, quantity } = req.body;
  
  const user = users[username];
  if (!user) {
    return res.json({ success: false, message: '用户不存在' });
  }
  
  if (!user.warehouse[cropType] || user.warehouse[cropType] < quantity) {
    return res.json({ success: false, message: '仓库中作物数量不足' });
  }
  
  const price = CROP_PRICES[cropType];
  const totalIncome = price * quantity;
  
  user.money += totalIncome;
  user.warehouse[cropType] -= quantity;
  
  res.json({
    success: true,
    message: `出售了${quantity}个${CROP_NAMES[cropType]}，获得${totalIncome}金币`,
    data: {
      money: user.money,
      warehouse: user.warehouse
    }
  });
});

app.post('/api/get-data', (req, res) => {
  const { username } = req.body;
  
  const user = users[username];
  if (!user) {
    return res.json({ success: false, message: '用户不存在' });
  }
  
  const userData = {
    username,
    money: user.money,
    farm: getFarmWithStatus(user.farm),
    seeds: user.seeds,
    warehouse: user.warehouse,
    seedPrices: SEED_PRICES,
    cropPrices: CROP_PRICES,
    cropNames: CROP_NAMES,
    growTime: GROW_TIME
  };
  
  res.json({ success: true, data: userData });
});

app.listen(PORT, () => {
  console.log(`农场游戏服务器运行在 http://localhost:${PORT}`);
});
