// Mock localStorage with storage
let storage = {};
const localStorageMock = {
  getItem: jest.fn((key) => storage[key] || null),
  setItem: jest.fn((key, value) => { storage[key] = value; }),
  removeItem: jest.fn((key) => { delete storage[key]; }),
  clear: jest.fn(() => { storage = {}; }),
};
global.localStorage = localStorageMock;

// Mock alert
global.alert = jest.fn();

// Mock document
const documentMock = {
  getElementById: jest.fn(),
};
global.document = documentMock;