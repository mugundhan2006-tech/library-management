class Book{
  constructor(title,author,isbn){
    this.title = title;
    this.author = author;
    this.isbn = isbn;
    this.issuedTo = null; // memberId
  }
}

class Member{
  constructor(name,id){
    this.name = name;
    this.id = id;
  }
}

class Library{
  constructor(){
    this.books = JSON.parse(localStorage.getItem('library_books')||'[]');
    this.members = JSON.parse(localStorage.getItem('library_members')||'[]');
    this.records = JSON.parse(localStorage.getItem('library_records')||'[]');
    this._rehydrate();
  }

  _rehydrate(){
    this.books = this.books.map(b=>Object.assign(new Book(),b));
    this.members = this.members.map(m=>Object.assign(new Member(),m));
  }

  save(){
    localStorage.setItem('library_books',JSON.stringify(this.books));
    localStorage.setItem('library_members',JSON.stringify(this.members));
    localStorage.setItem('library_records',JSON.stringify(this.records));
  }

  addBook(title,author,isbn){
    if(this.books.find(b=>b.isbn===isbn)) throw new Error('ISBN already exists');
    const book=new Book(title,author,isbn);
    this.books.push(book);
    this.save();
    return book;
  }

  addMember(name,id){
    if(this.members.find(m=>m.id===id)) throw new Error('Member ID exists');
    const mem=new Member(name,id);
    this.members.push(mem);
    this.save();
    return mem;
  }

  issueBook(isbn,memberId){
    const book=this.books.find(b=>b.isbn===isbn);
    const member=this.members.find(m=>m.id===memberId);
    if(!book) throw new Error('Book not found');
    if(!member) throw new Error('Member not found');
    if(book.issuedTo) throw new Error('Book already issued');
    book.issuedTo = memberId;
    const rec={isbn,memberId,issuedAt:new Date().toISOString(),returnedAt:null};
    this.records.push(rec);
    this.save();
    return rec;
  }

  returnBook(isbn){
    const book=this.books.find(b=>b.isbn===isbn);
    if(!book) throw new Error('Book not found');
    if(!book.issuedTo) throw new Error('Book is not issued');
    const memberId = book.issuedTo;
    book.issuedTo = null;
    const rec = this.records.slice().reverse().find(r=>r.isbn===isbn && !r.returnedAt);
    if(rec) rec.returnedAt = new Date().toISOString();
    this.save();
    return {isbn,memberId,returnedAt:rec?rec.returnedAt:null};
  }

  search(query){
    const q = (query||'').toLowerCase();
    return this.books.filter(b=>b.title.toLowerCase().includes(q)||b.author.toLowerCase().includes(q));
  }

  availableBooks(){
    return this.books.filter(b=>!b.issuedTo);
  }
}

// UI helpers
const lib = new Library();

const el = id=>document.getElementById(id);

function renderBooks(list){
  const container = el('booksList');
  container.innerHTML='';
  (list||lib.books).forEach(b=>{
    const div=document.createElement('div');div.className='item';
    const meta=document.createElement('div');meta.className='meta';
    meta.innerHTML=`<strong>${escapeHtml(b.title)}</strong> <div class="small">${escapeHtml(b.author)} — ISBN: ${b.isbn}</div>`;
    const controls=document.createElement('div');
    if(b.issuedTo){
      const badge=document.createElement('span');badge.className='badge';badge.textContent='Issued';
      controls.appendChild(badge);
      const ret=document.createElement('button');ret.textContent='Return';ret.onclick=()=>{try{lib.returnBook(b.isbn);refresh();}catch(e){alert(e.message)}}
      controls.appendChild(ret);
    } else {
      const issue=document.createElement('button');issue.textContent='Issue';issue.onclick=()=>promptIssue(b.isbn);
      controls.appendChild(issue);
    }
    div.appendChild(meta);div.appendChild(controls);container.appendChild(div);
  });
}

function renderMembers(){
  const container = el('membersList');container.innerHTML='';
  lib.members.forEach(m=>{
    const div=document.createElement('div');div.className='item';
    const meta=document.createElement('div');meta.className='meta';meta.innerHTML=`<strong>${escapeHtml(m.name)}</strong><div class="small">ID: ${m.id}</div>`;
    div.appendChild(meta);container.appendChild(div);
  });
}

function renderRecords(){
  const container = el('recordsList');container.innerHTML='';
  lib.records.slice().reverse().forEach(r=>{
    const div=document.createElement('div');div.className='item';
    const meta=document.createElement('div');meta.className='meta';
    meta.innerHTML=`ISBN: ${r.isbn} — Member: ${r.memberId} <div class="small">Issued: ${new Date(r.issuedAt).toLocaleString()} ${r.returnedAt?'<br>Returned: '+new Date(r.returnedAt).toLocaleString():''}</div>`;
    div.appendChild(meta);container.appendChild(div);
  });
}

function renderSearch(results){
  const container=el('searchResults');container.innerHTML='';
  results.forEach(b=>{
    const div=document.createElement('div');div.className='item';
    div.innerHTML=`<div class="meta"><strong>${escapeHtml(b.title)}</strong><div class="small">${escapeHtml(b.author)} — ISBN: ${b.isbn}</div></div>`;
    container.appendChild(div);
  });
}

function escapeHtml(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);}

function promptIssue(isbn){
  const memberId = prompt('Enter Member ID to issue to:');
  if(!memberId) return;
  try{lib.issueBook(isbn,memberId);refresh();}catch(e){alert(e.message)}
}

function refresh(){
  renderBooks();renderMembers();renderRecords();renderSearch([]);
}

// Form handlers
el('addBookForm').addEventListener('submit',(e)=>{
  e.preventDefault();
  try{
    lib.addBook(el('bookTitle').value.trim(),el('bookAuthor').value.trim(),el('bookISBN').value.trim());
    el('bookTitle').value='';el('bookAuthor').value='';el('bookISBN').value='';
    refresh();
  }catch(err){alert(err.message)}
});

el('addMemberForm').addEventListener('submit',(e)=>{
  e.preventDefault();
  try{
    lib.addMember(el('memberName').value.trim(),el('memberId').value.trim());
    el('memberName').value='';el('memberId').value='';
    refresh();
  }catch(err){alert(err.message)}
});

el('searchInput').addEventListener('input',(e)=>{
  const q=e.target.value.trim();
  if(!q){el('searchResults').innerHTML='';return}
  renderSearch(lib.search(q));
});

// Seed some sample data if empty
if(lib.books.length===0 && lib.members.length===0){
  try{
    lib.addBook('The Hobbit','J.R.R. Tolkien','978-0007525492');
    lib.addBook('1984','George Orwell','978-0451524935');
    lib.addMember('Alice','M001');
    lib.addMember('Bob','M002');
  }catch(e){}
}

refresh();
