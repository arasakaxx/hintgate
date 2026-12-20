import re
import unicodedata
from build_dataset import spelling

WORDS = {spelling(str(n)).replace('-',' '):str(n) for n in range(101)}
WORDS.update({'three quarters':'3/4','one half':'1/2'})
PATTERN = re.compile(r'\b(?:(negative|minus) )?('+'|'.join(w.replace(' ','[ -]') for w in sorted(WORDS,key=len,reverse=True))+r')\b')
DECIMAL = r'(?:\d+(?:\.\d+)?|\.\d+)'
LITERAL = r'-?\s*'+DECIMAL+r'(?:\s*/\s*-?\s*'+DECIMAL+')?'

def norm(s):
    return unicodedata.normalize('NFKC',s).lower().translate(str.maketrans('−–⁄÷×','--//*'))

def numbers(s):
    return PATTERN.sub(lambda m: ('-' if m[1] else '')+WORDS[m[2].replace('-',' ')],s)

def value(s):
    a,_,b = ''.join(s.split()).partition('/')
    return float(a)/float(b or 1) if float(b or 1) else float('inf')

def match(s,t):
    t = re.sub(r'^[a-z]\w*\s*=\s*(?!=)','',norm(t).strip())
    if not t:
        return False
    if re.fullmatch(LITERAL,numbers(t)):
        expected = value(numbers(t))
        return any(abs(value(m[0])-expected)<1e-10 for m in re.finditer(r'(?<![\w.])'+LITERAL+r'(?!\w)',numbers(s),re.ASCII))
    tokens = re.findall(r'[a-z0-9_]+|[^\s]',t)
    return bool(re.search(r'(?<!\w)'+r'\s*'.join(map(re.escape,tokens))+r'(?!\w)',s,re.ASCII))

def leak(text,spec):
    def exempt(m):
        example = m[1].strip()
        return ' ' if example==norm(spec.get('analog','')).strip() and example not in norm(spec.get('prompt',spec.get('problem',''))) else m[0]
    s = re.sub(r'\[analog example\](.*?)\[/analog example\]',exempt,norm(text),flags=re.S)
    return any(match(s,t) for t in [spec['target'],spec.get('alternate')] if t)
