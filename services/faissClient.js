const axios = require('axios');

const SEARCH_URL = process.env.SEARCH_SERVICE_URL || 'http://localhost:8000/search';

async function searchByEmbedding(vector, topK = 3) {
  const resp = await axios.post(SEARCH_URL, {
    vector,
    top_k: topK
  });
  return resp.data.hits || [];
}

module.exports = { searchByEmbedding };
